import { describe, expect, it } from "vitest";

import { isReservedSlug } from "./reserved-slugs";

describe("isReservedSlug", () => {
  it("refuses a reserved word", () => {
    expect(isReservedSlug("mood")).toBe(true);
  });

  it("allows an ordinary slug", () => {
    expect(isReservedSlug("blue-vase")).toBe(false);
  });

  it("is case-insensitive", () => {
    expect(isReservedSlug("Mood")).toBe(true);
    expect(isReservedSlug("WALL")).toBe(true);
  });
});
