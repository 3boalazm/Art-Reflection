import { describe, expect, it } from "vitest";

import { contrastRatio, relativeLuminance } from "./contrast";

describe("relativeLuminance", () => {
  it("is 0 for black and 1 for white", () => {
    expect(relativeLuminance("#000000")).toBeCloseTo(0, 5);
    expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 5);
  });

  it("expands a 3-digit hex the same as its 6-digit equivalent", () => {
    expect(relativeLuminance("#fff")).toBeCloseTo(relativeLuminance("#ffffff"), 10);
  });
});

describe("contrastRatio", () => {
  it("is 21:1 for black on white, the maximum possible ratio", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 1);
  });

  it("is 1:1 for a color against itself", () => {
    expect(contrastRatio("#B23324", "#B23324")).toBeCloseTo(1, 5);
  });

  it("does not depend on argument order", () => {
    expect(contrastRatio("#17140F", "#F4F2EE")).toBeCloseTo(contrastRatio("#F4F2EE", "#17140F"), 10);
  });
});
