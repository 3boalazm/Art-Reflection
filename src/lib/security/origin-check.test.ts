import { describe, expect, it } from "vitest";

import { checkOrigin } from "./origin-check";

const siteOrigin = "https://art-reflection.example";

describe("checkOrigin", () => {
  it("passes when Origin matches the site's own origin", () => {
    expect(checkOrigin({ origin: siteOrigin, referer: null }, siteOrigin)).toEqual({ allowed: true });
  });

  it("fails when Origin is a different site", () => {
    expect(checkOrigin({ origin: "https://evil.example", referer: null }, siteOrigin)).toEqual({
      allowed: false,
      reason: "mismatch",
    });
  });

  it("falls back to Referer's origin when Origin is absent", () => {
    expect(checkOrigin({ origin: null, referer: `${siteOrigin}/checkout` }, siteOrigin)).toEqual({ allowed: true });
  });

  it("fails when both Origin and Referer are absent", () => {
    expect(checkOrigin({ origin: null, referer: null }, siteOrigin)).toEqual({
      allowed: false,
      reason: "missing",
    });
  });

  it("fails on a malformed Referer rather than throwing", () => {
    expect(checkOrigin({ origin: null, referer: "not-a-url" }, siteOrigin)).toEqual({
      allowed: false,
      reason: "missing",
    });
  });
});
