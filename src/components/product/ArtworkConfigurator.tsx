"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { cartActions } from "@/components/commerce/cart-store";
import { FramedArtwork } from "@/components/physical/FramedArtwork";
import { ButtonLink, Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { CART_LIMITS } from "@/lib/cart/types";
import type { ArtworkImage, StoreMode } from "@/lib/catalog/types";
import { formatDimensions, formatLength, formatMoney } from "@/lib/format";
import type { Config } from "@/lib/pricing/types";
import type { AppLocale, Bilingual, Rect } from "@/lib/types";
import { cn } from "@/lib/ui/cn";

import { describeConfig } from "./describe-config";

/**
 * The product page's working half: the piece drawn as configured, the
 * choices, the price and the add-to-cart action. Every option, size and
 * price here was produced on the server by `src/lib/pricing`; choosing one
 * only switches between them. The cart API prices the line again (D16).
 */
export interface ConfigOption {
  config: Config;
  outer: Rect;
  print: Rect;
  window: Rect;
  faceWidthMm: number;
  depthMm: number;
  mountBorder: { x: number; y: number } | null;
  unitPriceMinor: number;
}

interface Swatch {
  code: string;
  name: Bilingual;
  hex: string;
}

const same = (a: Config, b: Config) => a.size === b.size && a.frame === b.frame && a.mount === b.mount;

const CHOICE =
  "relative flex min-h-12 cursor-pointer items-center gap-3 rounded-sm border border-line-strong bg-surface px-3.5 py-2.5 text-[0.9375rem] transition-[border-color,box-shadow,background-color] duration-(--duration-hover) ease-out hover:border-ink has-checked:border-ink has-checked:shadow-[inset_0_0_0_1px_var(--color-ink)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:bg-surface-sunken has-disabled:text-ink-3";

function Choice({
  name,
  value,
  checked,
  disabled = false,
  onSelect,
  children,
  className,
}: {
  name: string;
  value: string;
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn(CHOICE, className)}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        className="peer sr-only"
      />
      {children}
      <Icon
        name="check"
        className="ms-auto size-4 text-ink opacity-0 transition-opacity duration-(--duration-hover) peer-checked:opacity-100"
      />
    </label>
  );
}

export function ArtworkConfigurator({
  artwork,
  options,
  frames,
  mounts,
  initialConfig,
  mode,
  intro,
  outro,
}: {
  artwork: { slug: string; title: Bilingual; alt: Bilingual; image: ArtworkImage };
  options: ConfigOption[];
  frames: Swatch[];
  mounts: Swatch[];
  initialConfig: Config;
  mode: StoreMode;
  /** Title, code and description, rendered on the server. */
  intro: ReactNode;
  outro?: ReactNode;
}) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("artwork");
  const c = useTranslations("config");
  const common = useTranslations("common");
  const groupId = useId();
  const labels = { size: c("size"), frame: c("frame"), mount: c("mount"), noFrame: c("noFrame"), noMount: c("noMount") };

  const [config, setConfig] = useState<Config>(initialConfig);
  const [quantity, setQuantity] = useState(1);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const find = (wanted: Config) => options.find((option) => same(option.config, wanted));
  const current = find(config) ?? options[0];

  const sizes = useMemo(() => Array.from(new Set(options.map((option) => option.config.size))), [options]);
  const tallest = useMemo(() => Math.max(...options.map((option) => option.outer.h)), [options]);

  if (!current) {
    return (
      <div className="shell py-16">
        {intro}
        <Notice tone="warning" className="mt-8" title={t("unavailable")} />
      </div>
    );
  }

  const frame = frames.find((item) => item.code === current.config.frame) ?? null;
  const mount = mounts.find((item) => item.code === current.config.mount) ?? null;
  const summary = describeConfig(c, locale, {
    size: current.config.size,
    frameName: frame?.name ?? null,
    mountName: mount?.name ?? null,
  });

  function choose(next: Partial<Config>) {
    const wanted: Config = { ...current!.config, ...next };
    if (wanted.frame === null) {
      wanted.mount = null;
    }
    const match =
      find(wanted) ?? find({ ...wanted, mount: null }) ?? options.find((option) => option.config.size === wanted.size);
    if (!match) {
      return;
    }
    setConfig(match.config);
    setFeedback(null);
    // The configuration lives in the URL so it can be shared and survives the language switch (02 §3).
    const params = new URLSearchParams({
      size: match.config.size,
      frame: match.config.frame ?? "none",
      mount: match.config.mount ?? "none",
    });
    window.history.replaceState(null, "", `?${params.toString()}`);
  }

  async function add() {
    setPending(true);
    setFeedback(null);
    const result = await cartActions.addLine({ artworkSlug: artwork.slug, config: current!.config, quantity });
    setPending(false);
    if (result.ok) {
      setFeedback({ tone: "success", text: t("added") });
      return;
    }
    const code = result.problem.code;
    setFeedback({
      tone: "error",
      text:
        code === "CART_LIMIT"
          ? t("cartFull")
          : code === "PIECE_UNAVAILABLE" || code === "VALIDATION_FAILED"
            ? t("unavailable")
            : t("addFailed"),
    });
  }

  const ratio = current.outer.w / current.outer.h;
  const stageShare = 76 * Math.min(1, ratio);
  const studioParams = new URLSearchParams({
    art: artwork.slug,
    size: current.config.size,
    frame: current.config.frame ?? "none",
    mount: current.config.mount ?? "none",
  });

  const details: [label: string, value: string][] = [
    [c("outerSize"), formatDimensions(current.outer.w, current.outer.h, locale)],
    [c("printSize"), formatDimensions(current.print.w, current.print.h, locale)],
    [c("visibleArt"), formatDimensions(current.window.w, current.window.h, locale)],
  ];
  if (current.faceWidthMm > 0) {
    details.push([c("faceWidth"), formatLength(current.faceWidthMm, locale)], [c("depth"), formatLength(current.depthMm, locale)]);
  }

  return (
    <div className="shell grid gap-x-16 gap-y-8 pt-6 md:pt-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <figure className="m-0">
          <div className="flex aspect-[4/5] items-center justify-center bg-tile sm:aspect-square">
            <div
              key={`${current.config.size}-${current.config.frame}-${current.config.mount}`}
              className="motion-hang"
              style={{ width: `${stageShare.toFixed(2)}%` }}
            >
              <FramedArtwork
                image={artwork.image}
                alt={t("stageLabel", { title: artwork.alt[locale], config: summary })}
                resolved={current}
                frameHex={frame?.hex ?? null}
                mountHex={mount?.hex ?? null}
                sizes="(min-width: 1024px) 40vw, 76vw"
                priority
              />
            </div>
          </div>
          <figcaption className="label-text mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <span>{summary}</span>
            <span className="tabular-nums">{formatDimensions(current.outer.w, current.outer.h, locale)}</span>
          </figcaption>
        </figure>
      </div>

      <div className="min-w-0">
        {intro}

        <div className="mt-8 border-t border-line pt-6">
          <p className="text-sm text-ink-2">{t("price")}</p>
          <p key={current.unitPriceMinor} className="display-md motion-tick mt-1 tabular-nums" aria-live="polite">
            {formatMoney(current.unitPriceMinor, locale)}
          </p>
          {mode === "preview" ? <p className="label-text mt-2">{t("previewPrice")}</p> : null}
        </div>

        <form
          className="mt-8 flex flex-col gap-8"
          aria-label={t("configure")}
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
        >
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">{labels.size}</legend>
            <p className="label-text mb-3">{t("scaleNote")}</p>
            <div className="grid grid-cols-3 gap-2.5">
              {sizes.map((size) => {
                const option =
                  find({ ...current.config, size }) ??
                  find({ size, frame: current.config.frame, mount: null }) ??
                  options.find((item) => item.config.size === size);
                if (!option) {
                  return null;
                }
                // Each size's outline is drawn to one scale: the tallest option is 3rem high.
                const outline: CSSProperties = {
                  height: `${((option.outer.h / tallest) * 3).toFixed(3)}rem`,
                  aspectRatio: `${option.outer.w} / ${option.outer.h}`,
                };
                return (
                  <Choice
                    key={size}
                    name={`${groupId}-size`}
                    value={size}
                    checked={current.config.size === size}
                    onSelect={() => choose({ size })}
                    className="flex-col items-start gap-2 pt-3"
                  >
                    <span className="flex h-12 w-full items-end" aria-hidden="true">
                      <span dir="ltr" className="border border-ink-2 bg-tile" style={outline} />
                    </span>
                    <span className="font-semibold">
                      <bdi>{size}</bdi>
                    </span>
                    <span className="text-[0.8125rem] leading-snug text-ink-2 tabular-nums">
                      {formatDimensions(option.outer.w, option.outer.h, locale)}
                    </span>
                  </Choice>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 text-sm font-semibold">{labels.frame}</legend>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {frames.map((item) => {
                const available = options.some(
                  (option) => option.config.size === current.config.size && option.config.frame === item.code,
                );
                return (
                  <Choice
                    key={item.code}
                    name={`${groupId}-frame`}
                    value={item.code}
                    checked={current.config.frame === item.code}
                    disabled={!available}
                    onSelect={() => choose({ frame: item.code })}
                  >
                    <span
                      aria-hidden="true"
                      className="size-6 shrink-0 border border-line-strong"
                      style={{ backgroundColor: item.hex }}
                    />
                    <span>{item.name[locale]}</span>
                  </Choice>
                );
              })}
              {find({ size: current.config.size, frame: null, mount: null }) ? (
                <Choice
                  name={`${groupId}-frame`}
                  value="none"
                  checked={current.config.frame === null}
                  onSelect={() => choose({ frame: null })}
                >
                  <span aria-hidden="true" className="size-6 shrink-0 border border-dashed border-ink-3" />
                  <span>{labels.noFrame}</span>
                </Choice>
              ) : null}
            </div>
          </fieldset>

          <fieldset disabled={current.config.frame === null}>
            <legend className="mb-3 text-sm font-semibold">{labels.mount}</legend>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {mounts.map((item) => {
                const available =
                  current.config.frame !== null &&
                  find({ size: current.config.size, frame: current.config.frame, mount: item.code }) !== undefined;
                return (
                  <Choice
                    key={item.code}
                    name={`${groupId}-mount`}
                    value={item.code}
                    checked={current.config.mount === item.code}
                    disabled={!available}
                    onSelect={() => choose({ mount: item.code })}
                  >
                    <span
                      aria-hidden="true"
                      className="size-6 shrink-0 border border-line-strong"
                      style={{ backgroundColor: item.hex }}
                    />
                    <span>{item.name[locale]}</span>
                  </Choice>
                );
              })}
              <Choice
                name={`${groupId}-mount`}
                value="none"
                checked={current.config.mount === null}
                onSelect={() => choose({ mount: null })}
              >
                <span aria-hidden="true" className="size-6 shrink-0 border border-dashed border-ink-3" />
                <span>{labels.noMount}</span>
              </Choice>
            </div>
            {current.config.frame === null ? <p className="label-text mt-2">{t("mountNeedsFrame")}</p> : null}
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <QuantityStepper
              value={quantity}
              max={CART_LIMITS.maxQuantity}
              onChange={setQuantity}
              disabled={pending}
              labels={{ quantity: common("quantity"), decrease: common("decrease"), increase: common("increase") }}
            />
            <Button type="submit" size="lg" loading={pending} className="min-w-52 flex-1">
              {t("addToCart")}
            </Button>
          </div>

          {feedback ? (
            <Notice tone={feedback.tone} title={feedback.text} live className="motion-sheet">
              {feedback.tone === "success" ? (
                <span className="flex flex-wrap gap-x-5">
                  <ButtonLink href="/cart" variant="quiet">
                    {t("viewCart")}
                  </ButtonLink>
                  <ButtonLink href="/shop" variant="quiet">
                    {t("keepBrowsing")}
                  </ButtonLink>
                </span>
              ) : null}
            </Notice>
          ) : null}
        </form>

        <div className="mt-8 border-t border-line pt-6">
          <ButtonLink href={`/studio/wall?${studioParams.toString()}`} variant="secondary" block>
            <Icon name="ruler" />
            {t("seeOnWall")}
          </ButtonLink>
          <p className="label-text mt-2">{t("seeOnWallHint")}</p>
        </div>

        <section aria-labelledby={`${groupId}-details`} className="mt-10">
          <h2 id={`${groupId}-details`} className="mb-2 text-sm font-semibold">
            {t("details")}
          </h2>
          <dl className="border-t border-line">
            {details.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-6 border-b border-line py-3 text-[0.9375rem]">
                <dt className="text-ink-2">{label}</dt>
                <dd className="m-0 font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {outro}
      </div>
    </div>
  );
}
