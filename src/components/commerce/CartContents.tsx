"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

import { FramedArtwork } from "@/components/physical/FramedArtwork";
import { WallPiece, WallScene } from "@/components/physical/WallScene";
import { describeConfig } from "@/components/product/describe-config";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { Link } from "@/i18n/navigation";
import { CART_LIMITS } from "@/lib/cart/types";
import type { CartLineView, CartView } from "@/lib/cart/view";
import { formatDimensions, formatMoney, formatNumber, formatPercent } from "@/lib/format";
import type { AppLocale } from "@/lib/types";

import { cartActions, hydrateCart, refreshCart, useCart, type CartActionResult } from "./cart-store";
import {
  cartProblemKey,
  isolateName,
  productHref,
  sectionCart,
  staleAfter,
  unavailableReason,
  wallPictureItems,
  type CartProblemKey,
  type WallSection,
} from "./cart-sections";
import { CartTotals } from "./CartTotals";
import { LineThumb } from "./LineThumb";

/** A change in flight: the quantity being set, or `true` for a removal. */
type Pending = number | true;

const TITLE_LINK =
  "underline decoration-transparent underline-offset-4 transition-[text-decoration-color] duration-(--duration-hover) ease-out hover:decoration-ink";

function UnavailableNote({ reason, action }: { reason: string; action: string }) {
  const t = useTranslations();
  return (
    <p className="mt-2 flex items-start gap-1.5 text-sm text-error">
      <Icon name="alert" className="mt-0.5 size-4" />
      <span>
        <strong className="font-semibold">{t("cart.unavailable.label")}</strong>
        <span className="block">{reason}</span>
        <span className="block">{action}</span>
      </span>
    </p>
  );
}

function SingleLine({
  line,
  pending,
  failure,
  onQuantity,
  onRemove,
}: {
  line: CartLineView;
  pending: Pending | undefined;
  failure: CartProblemKey | null;
  onQuantity: (next: number) => void;
  onRemove: () => void;
}) {
  const t = useTranslations();
  const configText = useTranslations("config");
  const locale = useLocale() as AppLocale;

  const busy = pending !== undefined;
  const title = line.title?.[locale] ?? t("cart.unnamedWork");
  const summary = describeConfig(configText, locale, {
    size: line.config.size,
    frameName: line.frameName,
    mountName: line.mountName,
  });
  const quantity = typeof pending === "number" ? pending : line.quantity;
  const stepperLabels = {
    quantity: t("common.quantity"),
    decrease: t("common.decrease"),
    increase: t("common.increase"),
  };
  const reason = line.available ? null : t(`cart.unavailable.${unavailableReason(line.error)}`);
  const failureText = failure
    ? t(`cart.problems.${failure}`, { maxText: formatNumber(CART_LIMITS.maxQuantity, locale) })
    : null;

  return (
    <li
      aria-busy={busy || undefined}
      className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-4 border-t border-line py-6 sm:gap-x-6"
    >
      <LineThumb
        image={line.image}
        alt={line.alt?.[locale] ?? title}
        resolved={line.resolved}
        frameHex={line.frameSwatchHex}
        mountHex={line.mountHex}
      />
      <div className="min-w-0">
        <h3 className="display-sm">
          {line.title ? (
            <Link href={productHref(line.artworkSlug, line.config)} className={TITLE_LINK}>
              {title}
            </Link>
          ) : (
            title
          )}
        </h3>
        <p className="label-text mt-1">{summary}</p>
        {line.resolved ? (
          <p className="label-text tabular-nums">
            {t("cart.finishedSize", {
              size: formatDimensions(line.resolved.outer.w, line.resolved.outer.h, locale),
            })}
          </p>
        ) : null}
        {line.available ? (
          <p className="label-text tabular-nums">
            {t("cart.each", { price: formatMoney(line.unitPriceMinor, locale) })}
          </p>
        ) : null}
        {reason ? <UnavailableNote reason={reason} action={t("cart.unavailable.singleAction")} /> : null}
      </div>

      <div className="col-span-full flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:col-span-1 sm:col-start-2">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {line.available ? (
            <QuantityStepper
              value={quantity}
              max={CART_LIMITS.maxQuantity}
              onChange={onQuantity}
              disabled={busy}
              labels={stepperLabels}
            />
          ) : null}
          <Button
            variant="quiet"
            onClick={onRemove}
            loading={pending === true}
            disabled={typeof pending === "number"}
            aria-label={t("cart.removePiece", { title })}
          >
            {t("common.remove")}
          </Button>
        </div>
        {line.available ? (
          <p className="text-end">
            <span className="label-text block">{t("cart.lineTotalLabel")}</span>
            <span key={line.lineTotalMinor} className="motion-tick block text-base font-semibold tabular-nums">
              {formatMoney(line.lineTotalMinor, locale)}
            </span>
          </p>
        ) : null}
      </div>

      {failureText ? (
        <Notice tone="error" live title={t("cart.problems.title")} className="col-span-full">
          {failureText}
        </Notice>
      ) : null}
    </li>
  );
}

function WallPieceRow({ line }: { line: CartLineView }) {
  const t = useTranslations();
  const configText = useTranslations("config");
  const locale = useLocale() as AppLocale;

  const title = line.title?.[locale] ?? t("cart.unnamedWork");
  const summary = describeConfig(configText, locale, {
    size: line.config.size,
    frameName: line.frameName,
    mountName: line.mountName,
  });
  const reason = line.available ? null : t(`cart.unavailable.${unavailableReason(line.error)}`);

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-t border-line py-3">
      <div className="min-w-0">
        <p className="text-[0.9375rem] font-medium">
          {line.title ? (
            <Link href={productHref(line.artworkSlug, line.config)} className={TITLE_LINK}>
              {title}
            </Link>
          ) : (
            title
          )}
        </p>
        <p className="label-text">{summary}</p>
        {line.resolved ? (
          <p className="label-text tabular-nums">
            {t("cart.finishedSize", {
              size: formatDimensions(line.resolved.outer.w, line.resolved.outer.h, locale),
            })}
          </p>
        ) : null}
        {reason ? <UnavailableNote reason={reason} action={t("cart.unavailable.wallAction")} /> : null}
      </div>
      {line.available ? (
        <p className="text-[0.9375rem] tabular-nums">{formatMoney(line.lineSubtotalMinor, locale)}</p>
      ) : null}
    </li>
  );
}

function WallGroup({
  section,
  pending,
  failure,
  confirming,
  onAskRemove,
  onCancelRemove,
  onRemove,
}: {
  section: WallSection;
  pending: Pending | undefined;
  failure: CartProblemKey | null;
  confirming: boolean;
  onAskRemove: () => void;
  onCancelRemove: () => void;
  onRemove: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const baseId = useId();
  const triggerId = `${baseId}-remove`;
  const confirmId = `${baseId}-confirm`;
  const questionId = `${baseId}-question`;
  const wasConfirming = useRef(false);

  // The confirm step takes focus when it opens and hands it back when it is dismissed.
  useEffect(() => {
    if (confirming) {
      document.getElementById(confirmId)?.focus();
    } else if (wasConfirming.current) {
      document.getElementById(triggerId)?.focus();
    }
    wasConfirming.current = confirming;
  }, [confirming, confirmId, triggerId]);

  const { group, lines } = section;
  const busy = pending !== undefined;
  const name = group.name.trim() || t("cart.wallFallbackName");
  const countText = formatNumber(lines.length, locale);
  const meta = t("cart.wallMeta", {
    count: lines.length,
    countText,
    size: formatDimensions(group.wall.widthMm, group.wall.heightMm, locale),
  });
  const pictureItems = wallPictureItems(section);
  const failureText = failure
    ? t(`cart.problems.${failure}`, { maxText: formatNumber(CART_LIMITS.maxQuantity, locale) })
    : null;

  return (
    <li aria-busy={busy || undefined} className="border-t border-line py-8">
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        <div className="max-w-80 self-start overflow-hidden border border-line">
          <WallScene wall={group.wall} colorHex={group.wall.colorHex} label={t("cart.wallPicture", { name: isolateName(name) })}>
            {pictureItems.map((item) => (
              <WallPiece key={item.id} wall={group.wall} xMm={item.xMm} yMm={item.yMm} outer={item.resolved.outer}>
                <FramedArtwork
                  image={item.image}
                  alt=""
                  resolved={item.resolved}
                  frameHex={item.frameHex}
                  mountHex={item.mountHex}
                  sizes="96px"
                  elevation="flat"
                />
              </WallPiece>
            ))}
          </WallScene>
        </div>

        <div className="min-w-0">
          <h3 className="display-sm">
            <bdi>{name}</bdi>
          </h3>
          <p className="label-text mt-1 tabular-nums">{meta}</p>

          <ul className="mt-4 border-b border-line">
            {lines.map((line) => (
              <WallPieceRow key={line.id} line={line} />
            ))}
          </ul>

          <dl className="mt-3 text-[0.9375rem]">
            {group.discountMinor > 0 ? (
              <>
                <div className="flex items-baseline justify-between gap-6 py-1">
                  <dt className="text-ink-2">{t("cart.wallPiecesTotal")}</dt>
                  <dd className="tabular-nums">{formatMoney(group.subtotalMinor, locale)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-6 py-1">
                  <dt className="text-ink-2">
                    {t("cart.wallDiscount", { percent: formatPercent(group.discountBps, locale) })}
                  </dt>
                  <dd className="tabular-nums">{formatMoney(-group.discountMinor, locale)}</dd>
                </div>
              </>
            ) : null}
            <div className="flex items-baseline justify-between gap-6 py-1">
              <dt className="font-semibold">{t("cart.wallTotal")}</dt>
              <dd key={group.totalMinor} className="motion-tick text-base font-semibold tabular-nums">
                {formatMoney(group.totalMinor, locale)}
              </dd>
            </div>
          </dl>

          {confirming ? (
            <div
              role="group"
              aria-labelledby={questionId}
              className="motion-fade mt-4"
              onKeyDown={(event) => {
                if (event.key === "Escape" && !busy) {
                  onCancelRemove();
                }
              }}
            >
              <p id={questionId} className="text-[0.9375rem] font-medium">
                {t("cart.removeWallQuestion", { count: lines.length, countText })}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                <Button id={confirmId} variant="secondary" loading={busy} onClick={onRemove}>
                  {t("cart.removeWallConfirm")}
                </Button>
                <Button variant="quiet" disabled={busy} onClick={onCancelRemove}>
                  {t("cart.removeWallCancel")}
                </Button>
              </div>
            </div>
          ) : (
            <Button id={triggerId} variant="quiet" className="mt-2" onClick={onAskRemove}>
              {t("cart.removeWall")}
            </Button>
          )}

          {failureText ? (
            <Notice tone="error" live title={t("cart.problems.title")} className="mt-4">
              {failureText}
            </Notice>
          ) : null}
        </div>
      </div>
    </li>
  );
}

function CartSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" className="mt-10">
      <p role="status" className="sr-only">
        {label}
      </p>
      <div aria-hidden="true" className="motion-fade grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          {[0, 1, 2].map((item) => (
            <div key={item} className="flex gap-4 border-t border-line py-6">
              <div className="size-20 shrink-0 bg-tile sm:size-24" />
              <div className="flex-1">
                <div className="h-6 w-2/3 bg-surface-sunken" />
                <div className="mt-3 h-4 w-1/2 bg-surface-sunken" />
                <div className="mt-2 h-4 w-1/3 bg-surface-sunken" />
              </div>
            </div>
          ))}
        </div>
        <div>
          <div className="h-6 w-1/2 bg-surface-sunken" />
          <div className="mt-5 h-4 w-full bg-surface-sunken" />
          <div className="mt-3 h-4 w-full bg-surface-sunken" />
          <div className="mt-6 h-13 w-full bg-surface-sunken" />
        </div>
      </div>
    </div>
  );
}

/**
 * The cart page's body. The server seeds it with the cart it rendered;
 * after that every change asks the server and shows what it answers, so a
 * price or a quantity on screen is never one the browser made up (D16).
 */
export function CartContents({ initial }: { initial: CartView | null }) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const { view: stored, status } = useCart();
  const view = stored ?? initial;

  const [pending, setPending] = useState<Record<string, Pending>>({});
  const [failure, setFailure] = useState<{ targetId: string; key: CartProblemKey } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [confirmingGroup, setConfirmingGroup] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const inFlight = useRef(new Set<string>());
  const regionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initial) {
      hydrateCart(initial);
    }
  }, [initial]);

  async function run(targetId: string, marker: Pending, action: () => Promise<CartActionResult>): Promise<boolean> {
    if (inFlight.current.has(targetId)) {
      return false;
    }
    inFlight.current.add(targetId);
    setFailure(null);
    setAnnouncement("");
    setPending((current) => ({ ...current, [targetId]: marker }));

    const result = await action();

    inFlight.current.delete(targetId);
    setPending((current) => {
      const next = { ...current };
      delete next[targetId];
      return next;
    });
    if (result.ok) {
      return true;
    }
    setFailure({ targetId, key: cartProblemKey(result.problem) });
    if (staleAfter(result.problem.code)) {
      void refreshCart();
    }
    return false;
  }

  /** The removed row took the focus with it: put it on the cart region and say what happened. */
  function afterRemoval(message: string) {
    setAnnouncement(message);
    regionRef.current?.focus();
  }

  async function removeLine(line: CartLineView) {
    const title = line.title?.[locale] ?? t("cart.unnamedWork");
    if (await run(line.id, true, () => cartActions.removeLine(line.id))) {
      afterRemoval(t("cart.removedPiece", { title }));
    }
  }

  async function removeGroup(section: WallSection) {
    const name = section.group.name.trim() || t("cart.wallFallbackName");
    if (await run(section.group.id, true, () => cartActions.removeGroup(section.group.id))) {
      setConfirmingGroup(null);
      afterRemoval(t("cart.removedWall", { name: isolateName(name) }));
    }
  }

  async function retry() {
    setRetrying(true);
    await refreshCart();
    setRetrying(false);
  }

  let body;
  if (!view) {
    body =
      status === "error" ? (
        <div className="mt-10 max-w-xl">
          <Notice tone="error" live title={t("cart.error.title")}>
            {t("cart.error.body")}
          </Notice>
          <Button className="mt-5" variant="secondary" loading={retrying} onClick={() => void retry()}>
            {t("cart.error.retry")}
          </Button>
        </div>
      ) : (
        <CartSkeleton label={t("cart.loading")} />
      );
  } else if (view.empty) {
    body = (
      <div className="mt-8 md:mt-10">
        <h2 className="display-md">{t("cart.empty.title")}</h2>
        <p className="lede mt-3 max-w-[46ch]">{t("cart.empty.body")}</p>
        <div className="mt-8 flex flex-wrap gap-4">
          <ButtonLink href="/shop">{t("cart.empty.shop")}</ButtonLink>
          <ButtonLink href="/studio/wall" variant="secondary">
            {t("cart.empty.studio")}
          </ButtonLink>
        </div>
      </div>
    );
  } else {
    const { singles, walls } = sectionCart(view);
    const failureTargetShown =
      failure !== null &&
      (singles.some((line) => line.id === failure.targetId) ||
        walls.some((section) => section.group.id === failure.targetId));
    const orphanFailureText =
      failure && !failureTargetShown
        ? t(`cart.problems.${failure.key}`, { maxText: formatNumber(CART_LIMITS.maxQuantity, locale) })
        : null;
    const blocked = view.hasErrors;

    body = (
      <>
        <p className="lede mt-3 tabular-nums">
          {t("cart.count", { count: view.count, countText: formatNumber(view.count, locale) })}
        </p>

        <div className="mt-8 grid gap-x-16 gap-y-12 md:mt-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0">
            {orphanFailureText ? (
              <Notice tone="error" live title={t("cart.problems.title")} className="mb-6">
                {orphanFailureText}
              </Notice>
            ) : null}

            {singles.length > 0 ? (
              <section aria-labelledby="cart-pieces-heading">
                <h2 id="cart-pieces-heading" className="pb-3 text-sm font-semibold text-ink-2">
                  {t("cart.piecesHeading")}
                </h2>
                <ul className="border-b border-line">
                  {singles.map((line) => (
                    <SingleLine
                      key={line.id}
                      line={line}
                      pending={pending[line.id]}
                      failure={failure?.targetId === line.id ? failure.key : null}
                      onQuantity={(next) => void run(line.id, next, () => cartActions.setQuantity(line.id, next))}
                      onRemove={() => void removeLine(line)}
                    />
                  ))}
                </ul>
              </section>
            ) : null}

            {walls.length > 0 ? (
              <section aria-labelledby="cart-walls-heading" className={singles.length > 0 ? "mt-12" : undefined}>
                <h2 id="cart-walls-heading" className="pb-3 text-sm font-semibold text-ink-2">
                  {t("cart.wallsHeading")}
                </h2>
                <ul className="border-b border-line">
                  {walls.map((section) => (
                    <WallGroup
                      key={section.group.id}
                      section={section}
                      pending={pending[section.group.id]}
                      failure={failure?.targetId === section.group.id ? failure.key : null}
                      confirming={confirmingGroup === section.group.id}
                      onAskRemove={() => setConfirmingGroup(section.group.id)}
                      onCancelRemove={() => setConfirmingGroup(null)}
                      onRemove={() => void removeGroup(section)}
                    />
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          <aside aria-labelledby="cart-summary-heading" className="lg:sticky lg:top-28 lg:self-start">
            <h2 id="cart-summary-heading" className="display-sm">
              {t("cart.summary.heading")}
            </h2>
            <CartTotals totals={view.totals} className="mt-4" />

            {view.mode === "preview" ? (
              <Notice tone="info" className="mt-6">
                <p>{t("cart.summary.previewNote")}</p>
                <Link
                  href="/help#preview"
                  className="mt-1 inline-flex min-h-11 items-center font-medium text-ink underline decoration-line-strong underline-offset-4 transition-[text-decoration-color] duration-(--duration-hover) ease-out hover:decoration-ink"
                >
                  {t("cart.summary.previewLink")}
                </Link>
              </Notice>
            ) : null}

            {blocked ? (
              <>
                <p id="cart-blocked" className="mt-6 flex items-start gap-1.5 text-sm text-error">
                  <Icon name="alert" className="mt-0.5 size-4" />
                  <span>{t("cart.summary.blocked")}</span>
                </p>
                <Button size="lg" block disabled aria-describedby="cart-blocked" className="mt-3">
                  {t("cart.summary.checkout")}
                </Button>
              </>
            ) : (
              <ButtonLink href="/checkout" size="lg" block className="mt-6">
                {t("cart.summary.checkout")}
              </ButtonLink>
            )}
            <ButtonLink href="/shop" variant="quiet" block className="mt-2">
              {t("cart.summary.keepBrowsing")}
            </ButtonLink>
          </aside>
        </div>
      </>
    );
  }

  return (
    <div ref={regionRef} tabIndex={-1} className="focus:outline-none">
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {body}
    </div>
  );
}
