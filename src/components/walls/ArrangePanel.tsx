"use client";

import { useTranslations } from "next-intl";
import { memo, useId } from "react";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { formatLength, formatNumber } from "@/lib/format";
import type { AppLocale } from "@/lib/types";
import { FREE_TEMPLATE_ID, getTemplate } from "@/lib/walls";
import { GAP_RANGE, templatesFor } from "@/lib/walls/studio-state";

import { LEGEND, StudioChoice } from "./StudioChoice";

/**
 * Step "Arrange": the layouts that take this many pieces, the spacing between
 * them, and re-centring. A control that cannot apply right now stays visible
 * with the reason beside it.
 */
export const ArrangePanel = memo(function ArrangePanel({
  count,
  mode,
  templateId,
  gapMm,
  guidance,
  locale,
  onTemplate,
  onGap,
  onRecenter,
}: {
  count: number;
  mode: "template" | "free";
  templateId: string;
  gapMm: number;
  /** A sizing tip for the group as it stands, when there is one. */
  guidance: string | null;
  locale: AppLocale;
  onTemplate: (templateId: string) => void;
  onGap: (gapMm: number) => void;
  onRecenter: () => void;
}) {
  const t = useTranslations("studio");
  const id = useId();
  const gapId = `${id}-gap`;
  const gapNoteId = `${id}-gap-note`;

  if (count === 0) {
    return <p className="text-[0.9375rem] text-ink-2">{t("arrange.needPieces")}</p>;
  }

  const templates = templatesFor(count);
  const byHand = mode === "free";
  const current = byHand ? undefined : getTemplate(templateId);
  const gapNote = byHand ? t("arrange.gapByHand") : current && !current.adjustableGap ? t("arrange.gapFixed") : null;
  const gapText = formatLength(gapMm, locale);

  return (
    <div className="flex flex-col gap-8">
      <fieldset>
        <legend className={LEGEND}>{t("arrange.layout")}</legend>
        {templates.length === 0 ? (
          <Notice>{t("arrange.noTemplate", { countText: formatNumber(count, locale) })}</Notice>
        ) : (
          <div className="grid gap-2.5">
            {templates.map((template) => (
              <StudioChoice
                key={template.id}
                name={`${id}-layout`}
                value={template.id}
                checked={!byHand && template.id === templateId}
                onSelect={() => onTemplate(template.id)}
              >
                <span className="min-w-0">
                  <span className="block font-semibold">{template.name[locale]}</span>
                  <span className="label-text block">{template.bestFor[locale]}</span>
                </span>
              </StudioChoice>
            ))}
            {byHand ? (
              // Not a choice to make, but the truth about the wall: it shows as the selected option.
              <StudioChoice name={`${id}-layout`} value={FREE_TEMPLATE_ID} checked onSelect={() => undefined}>
                <span className="min-w-0">
                  <span className="block font-semibold">{t("arrange.byHand")}</span>
                  <span className="label-text block">{t("arrange.byHandHint")}</span>
                </span>
              </StudioChoice>
            ) : null}
          </div>
        )}
      </fieldset>

      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={gapId} className="text-sm font-semibold">
            {t("arrange.gap")}
          </label>
          <output htmlFor={gapId} className="text-sm text-ink-2 tabular-nums">
            {gapText}
          </output>
        </div>
        <input
          id={gapId}
          type="range"
          min={GAP_RANGE.minMm}
          max={GAP_RANGE.maxMm}
          step={GAP_RANGE.stepMm}
          value={gapMm}
          disabled={gapNote !== null}
          aria-valuetext={gapText}
          aria-describedby={gapNote ? gapNoteId : undefined}
          onChange={(event) => onGap(Number(event.target.value))}
          className="h-11 w-full cursor-pointer accent-ink disabled:cursor-not-allowed disabled:opacity-45"
        />
        {gapNote ? (
          <p id={gapNoteId} className="label-text">
            {gapNote}
          </p>
        ) : null}
      </div>

      <div>
        <Button variant="secondary" block onClick={onRecenter}>
          <Icon name="center" />
          {t("arrange.recenter")}
        </Button>
      </div>

      {guidance ? <Notice>{guidance}</Notice> : null}
    </div>
  );
});
