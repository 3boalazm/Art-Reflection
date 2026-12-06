/**
 * Left-to-right isolate (05 §3). A phone number, a signed amount or a
 * percentage inside Arabic text would otherwise be reordered by the bidi
 * algorithm. The marks travel with the string, so plain-text surfaces
 * (toasts, emails, `aria-label`s, WhatsApp) stay correct without `<bdi>`.
 */
import type { AppLocale } from "@/lib/types";

export const LRI = "⁦";
export const PDI = "⁩";

/** U+2212, the typographic minus (05 §3 "Signed amounts"). */
export const MINUS = "−";

export function isolateLtr(text: string): string {
  return `${LRI}${text}${PDI}`;
}

/** English is already left-to-right, so only Arabic output is isolated. */
export function isolateForLocale(text: string, locale: AppLocale): string {
  return locale === "ar" ? isolateLtr(text) : text;
}
