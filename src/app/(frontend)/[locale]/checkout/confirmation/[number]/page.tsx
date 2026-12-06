import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { isolateName } from "@/components/commerce/cart-sections";
import { LineThumb } from "@/components/commerce/LineThumb";
import { parseOrderNumberParam, requestSteps, sectionOrder } from "@/components/commerce/order-sections";
import { PrintButton } from "@/components/commerce/PrintButton";
import { describeConfig } from "@/components/product/describe-config";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { getCatalog, type Catalog } from "@/lib/catalog/queries";
import type { ArtworkImage } from "@/lib/catalog/types";
import {
  formatDate,
  formatDimensions,
  formatMoney,
  formatNumber,
  formatOrderNumber,
  formatPercent,
  formatPhone,
} from "@/lib/format";
import { getOrderForViewer } from "@/lib/orders/service";
import type { Order, OrderLine } from "@/lib/orders/types";
import type { ResolvedConfiguration } from "@/lib/pricing/types";
import { pageMetadata } from "@/lib/seo/metadata";
import type { AppLocale, Bilingual } from "@/lib/types";
import { cn } from "@/lib/ui/cn";

import { UnlockForm } from "./UnlockForm";

type Props = { params: Promise<{ locale: string; number: string }> };

/** The same for every number, real or not: the title never says whether a request exists. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, number } = await params;
  const t = await getTranslations({ locale });
  const parsed = parseOrderNumberParam(number);
  return pageMetadata({
    locale,
    path: parsed === null ? "/checkout" : `/checkout/confirmation/${parsed}`,
    title: t("metadata.titleTemplate", { title: t("metadata.orderTitle") }),
    description: t("order.metaDescription"),
    index: false,
  });
}

/** The catalog only adds pictures and colour names; the request reads fine without it. */
async function readCatalog(): Promise<Catalog | null> {
  try {
    return await getCatalog();
  } catch {
    return null;
  }
}

interface Piece {
  key: number;
  title: string;
  summary: string;
  size: string;
  quantity: string;
  amount: string;
  /** Unit price, shown when there is more than one. */
  each: string | null;
  thumb: {
    image: ArtworkImage;
    alt: string;
    resolved: ResolvedConfiguration;
    frameHex: string | null;
    mountHex: string | null;
  } | null;
}

function PieceItem({ piece }: { piece: Piece }) {
  return (
    <li className="flex gap-4 border-t border-line py-4">
      {piece.thumb ? <LineThumb size="sm" {...piece.thumb} /> : null}
      <div className="min-w-0 flex-1">
        <p className="font-medium">{piece.title}</p>
        <p className="label-text">{piece.summary}</p>
        <p className="label-text tabular-nums">{piece.size}</p>
        <p className="label-text tabular-nums">{piece.quantity}</p>
      </div>
      <p className="text-end tabular-nums">
        {piece.amount}
        {piece.each ? <span className="label-text block">{piece.each}</span> : null}
      </p>
    </li>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_minmax(0,1fr)] gap-x-4 py-1.5">
      <dt className="text-ink-2">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export default async function ConfirmationPage({ params }: Props) {
  const { locale: rawLocale, number: rawNumber } = await params;
  const number = parseOrderNumberParam(rawNumber);
  if (number === null) {
    notFound();
  }
  setRequestLocale(rawLocale);
  const locale = rawLocale as AppLocale;
  const t = await getTranslations();

  // Reads the visitor's cookies, so this page is rendered per request and never cached or shared.
  const access = await getOrderForViewer(number);

  if (access.state === "locked") {
    return (
      <section className="shell py-12 md:py-20">
        <p className="label-text tabular-nums">
          <bdi>{formatOrderNumber(number, locale)}</bdi>
        </p>
        <h1 className="display-lg mt-2">{t("order.locked.title")}</h1>
        <p className="lede mt-4 max-w-[52ch]">{t("order.locked.body")}</p>
        <UnlockForm number={String(number)} />
      </section>
    );
  }

  const order: Order = access.order;
  const configText = await getTranslations("config");
  const catalog = await readCatalog();

  const nameOf = (code: string | null, found: Bilingual | undefined): Bilingual | null =>
    code === null ? null : (found ?? { en: code, ar: code });

  const pieceOf = (line: OrderLine): Piece => {
    const artwork = catalog?.listed.find((item) => item.slug === line.artworkSlug);
    const frame = catalog?.reference.frames.find((item) => item.code === line.config.frame);
    const mount = catalog?.reference.mounts.find((item) => item.code === line.config.mount);
    const inWall = line.wallGroupId !== null;
    return {
      key: line.lineNo,
      title: line.title[locale],
      summary: describeConfig(configText, locale, {
        size: line.config.size,
        frameName: nameOf(line.config.frame, frame?.name),
        mountName: nameOf(line.config.mount, mount?.name),
      }),
      size: t("order.finishedSize", {
        size: formatDimensions(line.resolved.outer.w, line.resolved.outer.h, locale),
      }),
      quantity: t("order.quantity", { countText: formatNumber(line.quantity, locale) }),
      // A wall piece is always one piece: its own price here, the wall's discount on its own row below.
      amount: formatMoney(inWall ? line.unitPriceMinor : line.lineTotalMinor, locale),
      each: !inWall && line.quantity > 1 ? t("order.each", { price: formatMoney(line.unitPriceMinor, locale) }) : null,
      thumb: artwork
        ? {
            image: artwork.image,
            alt: artwork.alt[locale],
            resolved: line.resolved,
            frameHex: line.config.frame === null ? null : (frame?.swatchHex ?? null),
            mountHex: line.config.mount === null ? null : (mount?.hex ?? null),
          }
        : null,
    };
  };

  const { singles, walls } = sectionOrder(order);
  const steps = requestSteps(order).map((step, index) => ({
    ...step,
    numberText: formatNumber(index + 1, locale),
    label: t(`order.steps.${step.id}`),
    stateLabel: t(`order.steps.${step.state}`),
    body:
      step.id === "received"
        ? t("order.steps.receivedBody")
        : t(`order.steps.${step.id}${step.state === "todo" ? "Todo" : "Done"}`),
  }));

  const address = order.shippingAddress;
  const addressRows: [string, string][] = [
    [t("checkout.fields.governorate"), address.governorateName[locale]],
    [t("checkout.fields.city"), address.city],
    [t("checkout.fields.street"), address.street],
    [t("checkout.fields.building"), address.building],
    ...(address.floor ? [[t("checkout.fields.floor"), address.floor] as [string, string]] : []),
    ...(address.apartment ? [[t("checkout.fields.apartment"), address.apartment] as [string, string]] : []),
    ...(address.landmark ? [[t("checkout.fields.landmark"), address.landmark] as [string, string]] : []),
  ];
  const deliveryText = order.shippingPending
    ? t("order.totals.deliveryPending")
    : formatMoney(order.shippingMinor, locale);
  const totalLabel = order.shippingPending ? t("order.totals.total") : t("order.totals.totalWithDelivery");

  return (
    <article className="shell py-12 md:py-16">
      <header>
        <h1 className="display-lg">{t("order.receivedTitle")}</h1>
        <p className="lede mt-4 max-w-[56ch]">{t("order.receivedLede")}</p>
        <dl className="mt-8 flex flex-wrap gap-x-14 gap-y-4">
          <div>
            <dt className="label-text">{t("order.number")}</dt>
            <dd className="display-sm tabular-nums">
              <bdi>{formatOrderNumber(order.number, locale)}</bdi>
            </dd>
          </div>
          <div>
            <dt className="label-text">{t("order.placedOn")}</dt>
            <dd className="display-sm tabular-nums">{formatDate(order.placedAt, locale)}</dd>
          </div>
        </dl>
      </header>

      {order.status === "cancelled" ? (
        <Notice tone="warning" title={t("order.cancelledTitle")} className="mt-8 max-w-2xl" />
      ) : null}

      <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0">
          <section aria-labelledby="order-status-heading">
            <h2 id="order-status-heading" className="display-md">
              {t("order.statusHeading")}
            </h2>
            <ol className="mt-6">
              {steps.map((step) => (
                <li
                  key={step.id}
                  aria-current={step.state === "current" ? "step" : undefined}
                  className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 pb-6 last:pb-0"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-8 items-center justify-center rounded-full border text-sm font-semibold tabular-nums",
                      step.state === "todo" ? "border-line-strong text-ink-3" : "border-ink bg-ink text-ground",
                    )}
                  >
                    {step.state === "done" ? <Icon name="check" className="size-4" /> : step.numberText}
                  </span>
                  <div className="min-w-0 pt-1">
                    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      <span className={cn("font-semibold", step.state === "todo" && "text-ink-2")}>{step.label}</span>
                      <span className={cn("text-sm", step.state === "current" ? "font-semibold text-ink" : "text-ink-2")}>
                        {step.stateLabel}
                      </span>
                    </p>
                    <p className="mt-1 max-w-[56ch] text-[0.9375rem] leading-relaxed text-ink-2">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {order.status === "pending" ? (
            <section aria-labelledby="order-next-heading" className="mt-12 border-t border-line pt-8">
              <h2 id="order-next-heading" className="display-md">
                {t("order.nextHeading")}
              </h2>
              <p className="mt-4 max-w-[60ch] leading-relaxed text-ink-2">{t("order.nextBody")}</p>
            </section>
          ) : null}

          <section aria-labelledby="order-pieces-heading" className="mt-12 border-t border-line pt-8">
            <h2 id="order-pieces-heading" className="display-md">
              {t("order.piecesHeading")}
            </h2>
            {singles.length > 0 ? (
              <ul className="mt-5 border-b border-line">
                {singles.map((line) => {
                  const piece = pieceOf(line);
                  return <PieceItem key={piece.key} piece={piece} />;
                })}
              </ul>
            ) : null}
            {walls.map(({ group, lines }) => (
              <section key={group.id} className="mt-6 border-b border-line pb-3">
                <h3 className="pb-2 font-semibold">{t("order.wall", { name: isolateName(group.name) })}</h3>
                <ul>
                  {lines.map((line) => {
                    const piece = pieceOf(line);
                    return <PieceItem key={piece.key} piece={piece} />;
                  })}
                </ul>
                {group.discountMinor > 0 ? (
                  <p className="flex items-baseline justify-between gap-6 border-t border-line pt-3 text-[0.9375rem]">
                    <span className="text-ink-2">
                      {t("order.wallDiscount", { percent: formatPercent(group.discountBps, locale) })}
                    </span>
                    <span className="tabular-nums">{formatMoney(-group.discountMinor, locale)}</span>
                  </p>
                ) : null}
              </section>
            ))}
          </section>

          <section aria-labelledby="order-details-heading" className="mt-12 border-t border-line pt-8">
            <h2 id="order-details-heading" className="display-md">
              {t("order.detailsHeading")}
            </h2>
            <div className="mt-5 grid gap-x-12 gap-y-8 text-[0.9375rem] md:grid-cols-2">
              <div>
                <h3 className="pb-2 font-semibold">{t("order.contactHeading")}</h3>
                <dl>
                  <DetailRow label={t("order.name")}>
                    <bdi>{order.contact.name}</bdi>
                  </DetailRow>
                  <DetailRow label={t("order.phone")}>
                    <bdi dir="ltr" className="tabular-nums">
                      {formatPhone(order.contact.phoneE164, locale)}
                    </bdi>
                  </DetailRow>
                  {order.contact.email ? (
                    <DetailRow label={t("order.email")}>
                      <bdi dir="ltr">{order.contact.email}</bdi>
                    </DetailRow>
                  ) : null}
                </dl>
              </div>
              <div>
                <h3 className="pb-2 font-semibold">{t("order.addressHeading")}</h3>
                <dl>
                  {addressRows.map(([label, value]) => (
                    <DetailRow key={label} label={label}>
                      <bdi>{value}</bdi>
                    </DetailRow>
                  ))}
                </dl>
              </div>
              {order.customerNote ? (
                <div className="md:col-span-2">
                  <h3 className="pb-2 font-semibold">{t("order.noteHeading")}</h3>
                  <p className="max-w-[60ch] leading-relaxed whitespace-pre-line text-ink-2">
                    <bdi>{order.customerNote}</bdi>
                  </p>
                </div>
              ) : null}
            </div>
          </section>
        </div>

        <aside aria-labelledby="order-totals-heading" className="min-w-0 lg:sticky lg:top-28 lg:self-start">
          <h2 id="order-totals-heading" className="display-sm">
            {t("order.totals.heading")}
          </h2>
          <dl className="mt-4 text-[0.9375rem]">
            <div className="flex items-baseline justify-between gap-6 py-1.5">
              <dt className="text-ink-2">{t("order.totals.subtotal")}</dt>
              <dd className="tabular-nums">{formatMoney(order.subtotalMinor, locale)}</dd>
            </div>
            {order.wallDiscountMinor > 0 ? (
              <div className="flex items-baseline justify-between gap-6 py-1.5">
                <dt className="text-ink-2">{t("order.totals.wallDiscount")}</dt>
                <dd className="tabular-nums">{formatMoney(-order.wallDiscountMinor, locale)}</dd>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-6 py-1.5">
              <dt className="text-ink-2">{t("order.totals.delivery")}</dt>
              <dd className={order.shippingPending ? "text-end text-ink-2" : "tabular-nums"}>{deliveryText}</dd>
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-6 border-t border-line-strong pt-4">
              <dt className="font-semibold">{totalLabel}</dt>
              <dd className="display-sm tabular-nums">{formatMoney(order.totalMinor, locale)}</dd>
            </div>
          </dl>
          {order.storeMode === "preview" ? <p className="label-text mt-4">{t("order.totals.note")}</p> : null}

          <div className="mt-8 flex flex-wrap gap-x-4 gap-y-3 print:hidden">
            <ButtonLink href="/shop">{t("order.keepBrowsing")}</ButtonLink>
            <PrintButton>{t("order.print")}</PrintButton>
          </div>
        </aside>
      </div>
    </article>
  );
}
