/**
 * Lengths are integer millimetres (`*Mm`) and display in centimetres with at
 * most one decimal. Always width × height, in logical order with no forced
 * isolation: the bidi algorithm then puts width first for Arabic readers
 * too (05 §3 "Dimensions").
 */
import type { AppLocale } from "@/lib/types";

import { groupDigits } from "./number";

const UNIT_CM: Record<AppLocale, string> = { en: "cm", ar: "سم" };

/** `460` -> `46`, `634` -> `63.4`. A trailing `.0` is dropped. */
export function millimetresToCm(mm: number): string {
  const rounded = Math.max(0, Math.round(mm));
  const whole = Math.trunc(rounded / 10);
  const tenth = rounded % 10;
  return tenth === 0 ? groupDigits(whole) : `${groupDigits(whole)}.${tenth}`;
}

/** `(460, 634)` -> `46 × 63.4 cm` · `46 × 63.4 سم`. */
export function formatDimensions(wMm: number, hMm: number, locale: AppLocale): string {
  return `${millimetresToCm(wMm)} × ${millimetresToCm(hMm)} ${UNIT_CM[locale]}`;
}

/** One length: `2.5 cm` / `2.5 سم`. */
export function formatLength(mm: number, locale: AppLocale): string {
  return `${millimetresToCm(mm)} ${UNIT_CM[locale]}`;
}
