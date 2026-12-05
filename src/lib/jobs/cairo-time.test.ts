import { describe, expect, it } from "vitest";

import { cairoLocalHour, isCairoLocalHour } from "./cairo-time";

describe("cairoLocalHour", () => {
  it("resolves standard time (UTC+2) outside the DST window", () => {
    // 2026-12-05 — Egypt is on standard time (last DST window ended 2026-10-29).
    expect(cairoLocalHour(new Date("2026-12-05T10:00:00Z"))).toBe(12);
  });

  it("resolves daylight time (UTC+3) inside the DST window", () => {
    // 2026-07-01 — inside Egypt's 2026 DST window (24 Apr – 29 Oct, Law 34/2023).
    expect(cairoLocalHour(new Date("2026-07-01T10:00:00Z"))).toBe(13);
  });

  it("normalizes local midnight to hour 0, not 24", () => {
    // 22:00 UTC + standard UTC+2 = 00:00 local the next day.
    expect(cairoLocalHour(new Date("2026-12-05T22:00:00Z"))).toBe(0);
  });
});

describe("isCairoLocalHour", () => {
  it("matches the resolved local hour", () => {
    expect(isCairoLocalHour(12, new Date("2026-12-05T10:00:00Z"))).toBe(true);
    expect(isCairoLocalHour(13, new Date("2026-12-05T10:00:00Z"))).toBe(false);
  });
});
