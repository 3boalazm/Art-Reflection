/**
 * Phone numbers, order numbers and text ordering (05 §3). Phones and order
 * numbers are isolated in Arabic so their groups and the `#` keep their
 * order inside right-to-left text.
 */
import type { AppLocale } from "@/lib/types";

import { isolateForLocale } from "./bidi";

// An Egyptian mobile: +20, then 1 and nine more digits. Also accepts the national 01… form.
const EGYPT_MOBILE = /^(?:\+20|0020|0)(1\d{9})$/;

/** `'+201012345678'` -> `010 1234 5678`. Any other number is returned as written. */
export function formatPhone(phoneE164: string, locale: AppLocale): string {
  const compact = phoneE164.replace(/[\s-]/g, "");
  const match = EGYPT_MOBILE.exec(compact);
  if (!match?.[1]) {
    return isolateForLocale(compact, locale);
  }
  const national = `0${match[1]}`;
  return isolateForLocale(`${national.slice(0, 3)} ${national.slice(3, 7)} ${national.slice(7)}`, locale);
}

/** `100245` -> `#100245`. No grouping: it is a code, not a quantity. */
export function formatOrderNumber(orderNumber: number | string, locale: AppLocale): string {
  return isolateForLocale(`#${String(orderNumber)}`, locale);
}

const collators: Record<AppLocale, Intl.Collator> = {
  en: new Intl.Collator("en"),
  ar: new Intl.Collator("ar"),
};

/** For alphabetical lists (governorates, artists): never `Array.sort()`'s code-unit order. */
export function compareText(a: string, b: string, locale: AppLocale): number {
  return collators[locale].compare(a, b);
}

/** `["A4", "A3", "A2"]` -> `A4, A3 and A2` / `A4 و A3 و A2`, or with "or" for alternatives. */
export function formatList(items: readonly string[], locale: AppLocale, type: "and" | "or" = "and"): string {
  return new Intl.ListFormat(locale, { style: "long", type: type === "and" ? "conjunction" : "disjunction" }).format(items);
}
