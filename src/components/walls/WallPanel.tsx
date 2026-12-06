"use client";

import { useTranslations } from "next-intl";
import { memo, useId, useState } from "react";

import { TextField } from "@/components/ui/Field";
import { formatDimensions, formatLength, millimetresToCm } from "@/lib/format";
import type { AppLocale } from "@/lib/types";
import { FURNITURE_NOUNS, ROOM_PRESETS, WALL_COLORS, WALL_LIMITS, getRoomPreset, type WallSpec } from "@/lib/walls";

import { LEGEND, StudioChoice, Swatch } from "./StudioChoice";

/**
 * A wall measurement in centimetres. Typing is never corrected mid-word: a
 * value inside the limits applies at once, anything else waits for the field
 * to lose focus (or Enter) and is then brought into range.
 */
function SizeField({
  id,
  label,
  valueMm,
  minMm,
  maxMm,
  describedBy,
  onCommit,
}: {
  id: string;
  label: string;
  valueMm: number;
  minMm: number;
  maxMm: number;
  describedBy: string;
  onCommit: (mm: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  const toMm = (text: string): number | null => {
    const cm = Number(text);
    return text.trim() !== "" && Number.isFinite(cm) ? Math.round(cm * 10) : null;
  };

  return (
    <TextField
      id={id}
      label={label}
      type="number"
      inputMode="numeric"
      dir="ltr"
      min={minMm / 10}
      max={maxMm / 10}
      step={1}
      aria-describedby={describedBy}
      value={draft ?? millimetresToCm(valueMm)}
      onChange={(event) => {
        const text = event.target.value;
        setDraft(text);
        const mm = toMm(text);
        if (mm !== null && mm >= minMm && mm <= maxMm) onCommit(mm);
      }}
      onBlur={() => {
        if (draft === null) return;
        const mm = toMm(draft);
        if (mm !== null) onCommit(mm);
        setDraft(null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

export const WallPanel = memo(function WallPanel({
  wall,
  presetId,
  locale,
  onPreset,
  onSize,
  onColor,
  onFurniture,
}: {
  wall: WallSpec;
  presetId: string | null;
  locale: AppLocale;
  onPreset: (presetId: string) => void;
  onSize: (size: { widthMm?: number; heightMm?: number }) => void;
  onColor: (colorHex: string) => void;
  onFurniture: (show: boolean) => void;
}) {
  const t = useTranslations("studio");
  const id = useId();
  const hintId = `${id}-size-hint`;

  const preset = presetId ? getRoomPreset(presetId) : undefined;
  const offered = preset?.furniture ?? preset?.optionalFurniture;
  const shown = wall.furniture ?? null;
  const furnitureName = offered ? FURNITURE_NOUNS[offered.type][locale] : null;

  return (
    <div className="flex flex-col gap-8">
      <fieldset>
        <legend className={LEGEND}>{t("wall.room")}</legend>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-1 xl:grid-cols-2">
          {ROOM_PRESETS.map((room) => (
            <StudioChoice
              key={room.id}
              name={`${id}-room`}
              value={room.id}
              checked={room.id === presetId}
              onSelect={() => onPreset(room.id)}
            >
              <span className="min-w-0">{room.name[locale]}</span>
            </StudioChoice>
          ))}
        </div>

        {furnitureName ? (
          <div className="mt-3">
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[0.9375rem]">
              <input
                type="checkbox"
                checked={shown !== null}
                onChange={(event) => onFurniture(event.target.checked)}
                className="size-5 shrink-0 accent-ink"
              />
              <span>
                {t("wall.furniture", { furniture: furnitureName })}
                {shown ? (
                  <span className="ms-2 text-ink-2 tabular-nums">{formatDimensions(shown.widthMm, shown.heightMm, locale)}</span>
                ) : null}
              </span>
            </label>
            {shown ? (
              <p className="label-text">{t("wall.furnitureHint", { distance: formatLength(wall.clearanceMm, locale) })}</p>
            ) : null}
          </div>
        ) : null}
      </fieldset>

      <fieldset>
        <legend className={LEGEND}>{t("wall.size")}</legend>
        <div className="grid grid-cols-2 gap-3">
          <SizeField
            id={`${id}-width`}
            label={t("wall.width")}
            valueMm={wall.widthMm}
            minMm={WALL_LIMITS.minWidthMm}
            maxMm={WALL_LIMITS.maxWidthMm}
            describedBy={hintId}
            onCommit={(widthMm) => onSize({ widthMm })}
          />
          <SizeField
            id={`${id}-height`}
            label={t("wall.height")}
            valueMm={wall.heightMm}
            minMm={WALL_LIMITS.minHeightMm}
            maxMm={WALL_LIMITS.maxHeightMm}
            describedBy={hintId}
            onCommit={(heightMm) => onSize({ heightMm })}
          />
        </div>
        <p id={hintId} className="label-text mt-2">
          {t("wall.sizeHint", {
            minWidth: formatLength(WALL_LIMITS.minWidthMm, locale),
            maxWidth: formatLength(WALL_LIMITS.maxWidthMm, locale),
            minHeight: formatLength(WALL_LIMITS.minHeightMm, locale),
            maxHeight: formatLength(WALL_LIMITS.maxHeightMm, locale),
          })}
        </p>
      </fieldset>

      <fieldset>
        <legend className={LEGEND}>{t("wall.color")}</legend>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-1 xl:grid-cols-2">
          {WALL_COLORS.map((color) => (
            <StudioChoice
              key={color.id}
              name={`${id}-color`}
              value={color.id}
              checked={color.hex === wall.colorHex}
              onSelect={() => onColor(color.hex)}
            >
              <Swatch hex={color.hex} />
              <span className="min-w-0">{color.name[locale]}</span>
            </StudioChoice>
          ))}
        </div>
      </fieldset>
    </div>
  );
});
