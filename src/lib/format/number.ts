/**
 * Numbers print with Western digits 0-9 in both languages (D07). One fixed
 * `en-US` + `latn` formatter serves both locales, so server and client agree
 * whatever CLDR data the runtime ships (`ar-EG` can give ١٬٩٠٠).
 */
import type { AppLocale } from "@/lib/types";

import { isolateForLocale, MINUS } from "./bidi";

const integerFormat = new Intl.NumberFormat("en-US", {
  numberingSystem: "latn",
  useGrouping: true,
  maximumFractionDigits: 0,
});

const decimalFormat = new Intl.NumberFormat("en-US", {
  numberingSystem: "latn",
  useGrouping: true,
  maximumFractionDigits: 3,
});

/** `1900` -> `1,900`. For non-negative integers only; callers handle the sign. */
export function groupDigits(nonNegativeInteger: number): string {
  return integerFormat.format(nonNegativeInteger);
}

/** `1900` -> `1,900` in both languages. A negative number is isolated in Arabic. */
export function formatNumber(n: number, locale: AppLocale): string {
  // `|| 0` folds -0 and NaN into 0, so a zero never prints a sign.
  const value = n || 0;
  if (value >= 0) {
    return decimalFormat.format(value);
  }
  return isolateForLocale(`${MINUS}${decimalFormat.format(-value)}`, locale);
}

/** Basis points to a percentage: `500` -> `5%`, `750` -> `7.5%`. Isolated in Arabic. */
export function formatPercent(bps: number, locale: AppLocale): string {
  const rounded = Math.round(bps) || 0;
  const abs = Math.abs(rounded);
  const whole = Math.trunc(abs / 100);
  const hundredths = abs % 100;
  const fraction = hundredths === 0 ? "" : `.${String(hundredths).padStart(2, "0").replace(/0$/, "")}`;
  const sign = rounded < 0 ? MINUS : "";
  return isolateForLocale(`${sign}${whole}${fraction}%`, locale);
}
