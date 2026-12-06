"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { formatLength } from "@/lib/format";
import type { Config } from "@/lib/pricing/types";
import type { AppLocale } from "@/lib/types";
import { WALL_LIMITS } from "@/lib/walls/types";
import { cn } from "@/lib/ui/cn";

import { LEGEND, StudioChoice, Swatch } from "./StudioChoice";
import type { PieceOption, PieceOptions } from "./studio-options";
import type { PieceView } from "./studio-types";

const sameConfig = (a: Config, b: Config) => a.size === b.size && a.frame === b.frame && a.mount === b.mount;

function OptionGroup({
  legend,
  name,
  options,
  current,
  columns,
  onConfig,
}: {
  legend: string;
  name: string;
  options: PieceOption[];
  current: Config;
  columns: string;
  onConfig: (config: Config) => void;
}) {
  return (
    <fieldset>
      <legend className={LEGEND}>{legend}</legend>
      <div className={cn("grid gap-2.5", columns)}>
        {options.map((option) => (
          <StudioChoice
            key={option.code ?? "none"}
            name={name}
            value={option.code ?? "none"}
            checked={sameConfig(option.config, current)}
            onSelect={() => onConfig(option.config)}
          >
            {option.detail === null ? <Swatch hex={option.hex} /> : null}
            <span className="min-w-0">
              {option.detail === null ? (
                option.name
              ) : (
                <>
                  <bdi className="block font-semibold">{option.name}</bdi>
                  <span className="block text-[0.8125rem] leading-snug text-ink-2 tabular-nums">{option.detail}</span>
                </>
              )}
            </span>
          </StudioChoice>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * The selected piece: what it is, its finished size and price, how it is
 * made, where it hangs. With nothing selected it lists the wall's pieces, so
 * a piece too small to press comfortably on a phone can still be picked.
 */
export function PiecePanel({
  piece,
  pieces,
  options,
  labels,
  locale,
  onSelect,
  onConfig,
  onNudge,
  onRemove,
}: {
  piece: PieceView | null;
  pieces: PieceView[];
  options: PieceOptions | null;
  /** From the shared `config` messages. */
  labels: { size: string; frame: string; mount: string; outerSize: string };
  locale: AppLocale;
  onSelect: (id: string | null) => void;
  onConfig: (id: string, config: Config) => void;
  onNudge: (id: string, dxMm: number, dyMm: number) => void;
  onRemove: (id: string) => void;
}) {
  const t = useTranslations("studio");
  const id = useId();
  const step = WALL_LIMITS.snapMm;

  if (!piece || !options) {
    return (
      <div>
        <p className="text-[0.9375rem] text-ink-2">{pieces.length === 0 ? t("piece.noneEmpty") : t("piece.none")}</p>
        {pieces.length > 0 ? (
          <>
            <h3 className="mt-6 mb-1 text-sm font-semibold">{t("piece.list")}</h3>
            <ul className="border-t border-line">
              {pieces.map((entry) => (
                <li key={entry.id} className="border-b border-line">
                  <button
                    type="button"
                    onClick={() => onSelect(entry.id)}
                    className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-start transition-colors duration-(--duration-hover) ease-out hover:bg-surface-sunken active:bg-surface-sunken"
                  >
                    <span className="min-w-0">
                      <span className="block text-[0.9375rem] font-semibold">{entry.title}</span>
                      <span className="label-text block">{entry.summary}</span>
                    </span>
                    <Icon name="arrow" directional className="size-4 text-ink-3" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    );
  }

  const move = (dxMm: number, dyMm: number) => onNudge(piece.id, dxMm, dyMm);
  // `!`: these must win over the button's own padding and size, whatever order the CSS is emitted in.
  const PAD = "px-2! text-sm!";

  return (
    <div className="flex flex-col gap-7">
      <div>
        <h3 className="display-sm">{piece.title}</h3>
        <dl className="mt-3 border-t border-line text-[0.9375rem]">
          <div className="flex items-baseline justify-between gap-4 border-b border-line py-2.5">
            <dt className="text-ink-2">{labels.outerSize}</dt>
            <dd key={piece.sizeText} className="motion-tick m-0 font-medium tabular-nums">
              {piece.sizeText}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-b border-line py-2.5">
            <dt className="text-ink-2">{t("piece.price")}</dt>
            <dd key={piece.priceText} className="motion-tick m-0 font-semibold tabular-nums">
              {piece.priceText}
            </dd>
          </div>
        </dl>
      </div>

      <OptionGroup
        legend={labels.size}
        name={`${id}-size`}
        options={options.sizes}
        current={piece.config}
        columns="grid-cols-3 lg:grid-cols-1 xl:grid-cols-3"
        onConfig={(config) => onConfig(piece.id, config)}
      />
      <OptionGroup
        legend={labels.frame}
        name={`${id}-frame`}
        options={options.frames}
        current={piece.config}
        columns="grid-cols-2 lg:grid-cols-1 xl:grid-cols-2"
        onConfig={(config) => onConfig(piece.id, config)}
      />
      {piece.config.frame === null ? (
        <p className="label-text">{t("piece.mountNeedsFrame")}</p>
      ) : (
        <OptionGroup
          legend={labels.mount}
          name={`${id}-mount`}
          options={options.mounts}
          current={piece.config}
          columns="grid-cols-2 lg:grid-cols-1 xl:grid-cols-2"
          onConfig={(config) => onConfig(piece.id, config)}
        />
      )}

      <fieldset>
        <legend className={LEGEND}>{t("piece.move")}</legend>
        {/* The wall does not mirror, so neither does this pad: left is the wall's left in both languages. */}
        <div dir="ltr" className="grid grid-cols-3 gap-2">
          <Button variant="secondary" className={cn(PAD, "col-start-2")} onClick={() => move(0, -step)}>
            <Icon name="arrow" className="size-4 -rotate-90" />
            {t("piece.up")}
          </Button>
          <Button variant="secondary" className={cn(PAD, "col-start-1 row-start-2")} onClick={() => move(-step, 0)}>
            <Icon name="arrow" className="size-4 rotate-180" />
            {t("piece.left")}
          </Button>
          <Button variant="secondary" className={cn(PAD, "col-start-3 row-start-2")} onClick={() => move(step, 0)}>
            {t("piece.right")}
            <Icon name="arrow" className="size-4" />
          </Button>
          <Button variant="secondary" className={cn(PAD, "col-start-2 row-start-3")} onClick={() => move(0, step)}>
            <Icon name="arrow" className="size-4 rotate-90" />
            {t("piece.down")}
          </Button>
        </div>
        <p className="label-text mt-2">{t("piece.moveHint", { step: formatLength(step, locale) })}</p>
      </fieldset>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-5">
        <Button variant="secondary" onClick={() => onRemove(piece.id)}>
          <Icon name="trash" className="size-4" />
          {t("piece.remove")}
        </Button>
        <Button variant="quiet" onClick={() => onSelect(null)}>
          {t("piece.done")}
        </Button>
      </div>
    </div>
  );
}
