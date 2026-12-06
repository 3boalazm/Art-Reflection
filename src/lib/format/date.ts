/**
 * Dates print as day, month name, year with Western digits. Month names are
 * tables, not `Intl` output, because CLDR's Arabic month names vary by
 * region and version; Egypt uses the names below (05 §3).
 */
import type { AppLocale } from "@/lib/types";

const MONTHS: Record<AppLocale, readonly string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
};

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

// An instant is shown on the calendar day it falls on in Egypt, wherever the server runs.
const cairoParts = new Intl.DateTimeFormat("en-US", {
  timeZone: "Africa/Cairo",
  calendar: "gregory",
  numberingSystem: "latn",
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

function calendarDate(value: string | Date): { year: number; month: number; day: number } {
  if (typeof value === "string") {
    const match = DATE_ONLY.exec(value);
    if (match) {
      // A date-only string is already a calendar day: no time-zone shift.
      return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
    }
  }
  const instant = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(instant.getTime())) {
    throw new RangeError("formatDate: invalid date");
  }
  const parts = cairoParts.formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((part) => part.type === type)?.value);
  return { year: read("year"), month: read("month"), day: read("day") };
}

/** `'2026-12-14'` -> `14 Dec 2026` · `14 ديسمبر 2026`. Accepts a date-only string, an ISO timestamp or a `Date`. */
export function formatDate(value: string | Date, locale: AppLocale): string {
  const { year, month, day } = calendarDate(value);
  const monthName = MONTHS[locale][month - 1];
  if (monthName === undefined || !Number.isInteger(day) || day < 1 || day > 31) {
    throw new RangeError("formatDate: invalid date");
  }
  return `${day} ${monthName} ${year}`;
}
