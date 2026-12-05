/**
 * Pure — no framework or SDK import (08 §3). Cron schedules run in UTC;
 * `payload.config.ts` schedules bound to a local hour (08 §5) must check
 * this instead of assuming a fixed UTC offset.
 *
 * Egypt reinstated daylight saving time via Law No. 34/2023 (last Friday of
 * April to last Thursday of October, UTC+2 standard / UTC+3 during DST) —
 * verified against current reporting as of this story, not assumed from the
 * blueprint text. Rather than encode that rule by hand (and have it go
 * stale if the law changes again, as it already has once), this resolves
 * the current offset from the `Africa/Cairo` IANA zone through `Intl`,
 * which is backed by the ICU time-zone database Node ships and updates —
 * correct across any future DST change without a code change here.
 */
export function cairoLocalHour(at: Date = new Date()): number {
  const formatted = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    hour12: false,
    timeZone: "Africa/Cairo",
  }).format(at);
  // "24" at local midnight with hour12: false — normalize to 0.
  return Number(formatted) % 24;
}

export function isCairoLocalHour(hour: number, at: Date = new Date()): boolean {
  return cairoLocalHour(at) === hour;
}
