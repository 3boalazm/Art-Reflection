/**
 * Money is integer piasters (`*Minor`). Pounds and piasters are split with
 * integer arithmetic, never by dividing into a float.
 */
import type { AppLocale } from "@/lib/types";

import { isolateLtr, MINUS } from "./bidi";
import { groupDigits } from "./number";

export interface FormatMoneyOptions {
  /** Also print `+` on a positive amount. A negative amount always keeps its minus. */
  signed?: boolean;
}

const CURRENCY: Record<AppLocale, string> = { en: "EGP", ar: "ج.م" };

/**
 * `190000` -> `EGP 1,900` · `1,900 ج.م`. Decimals appear only when the
 * piasters are non-zero. In Arabic a signed number is isolated but the
 * currency label is not, so the label stays on the same side as in unsigned
 * prices (05 §3).
 */
export function formatMoney(minor: number, locale: AppLocale, options: FormatMoneyOptions = {}): string {
  const rounded = Math.round(minor) || 0;
  const abs = Math.abs(rounded);
  const pounds = Math.trunc(abs / 100);
  const piasters = abs % 100;
  const amount = piasters === 0 ? groupDigits(pounds) : `${groupDigits(pounds)}.${String(piasters).padStart(2, "0")}`;
  const sign = rounded < 0 ? MINUS : options.signed && rounded > 0 ? "+" : "";

  if (locale === "ar") {
    const number = sign === "" ? amount : isolateLtr(`${sign}${amount}`);
    return `${number} ${CURRENCY.ar}`;
  }
  return `${sign}${CURRENCY.en} ${amount}`;
}
