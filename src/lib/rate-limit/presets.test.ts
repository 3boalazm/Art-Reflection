import { describe, expect, it } from "vitest";

import { RATE_LIMIT_PRESETS } from "./presets";

describe("RATE_LIMIT_PRESETS", () => {
  it("fails closed only for magic-link and track-order, per 08 §9", () => {
    const closed = Object.entries(RATE_LIMIT_PRESETS)
      .filter(([, preset]) => preset.failMode === "closed")
      .map(([key]) => key)
      .sort();

    expect(closed).toEqual(["magicLinkPerEmail", "magicLinkPerIp", "trackOrderPerIp", "trackOrderPerOrder"].sort());
  });

  it("matches the spec's starting values for magic link", () => {
    expect(RATE_LIMIT_PRESETS.magicLinkPerEmail).toMatchObject({ limit: 3, windowMs: 15 * 60_000, failMode: "closed" });
    expect(RATE_LIMIT_PRESETS.magicLinkPerIp).toMatchObject({ limit: 10, windowMs: 15 * 60_000, failMode: "closed" });
  });

  it("matches the spec's starting values for listing/search/pricing", () => {
    expect(RATE_LIMIT_PRESETS.listingSearchPricingPerIp).toMatchObject({ limit: 120, windowMs: 60_000, failMode: "open" });
  });

  it("gives every preset a unique, stable name", () => {
    const names = Object.values(RATE_LIMIT_PRESETS).map((preset) => preset.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
