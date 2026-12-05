import { describe, expect, it } from "vitest";

import { parseColorTokens } from "./parse-design-md";

describe("parseColorTokens", () => {
  it("extracts a token's hex value from a table row", () => {
    const markdown = "| `--color-ground` | Page background | `#F4F2EE` | — |";
    expect(parseColorTokens(markdown)).toEqual({ "--color-ground": "#F4F2EE" });
  });

  it("extracts a non-hex CSS expression wrapped in backticks", () => {
    const markdown =
      "| `--color-line` | Hairlines | ink at 10% | `color-mix(in oklab, var(--color-ink) 10%, transparent)` |";
    expect(parseColorTokens(markdown)).toEqual({
      "--color-line": "color-mix(in oklab, var(--color-ink) 10%, transparent)",
    });
  });

  it("reads every row in a multi-line table", () => {
    const markdown = [
      "| Token | Role | Value | Contrast |",
      "|---|---|---|---|",
      "| `--color-ground` | Page background | `#F4F2EE` | — |",
      "| `--color-ink` | Primary text | `#17140F` | ~17.9:1 |",
    ].join("\n");
    expect(parseColorTokens(markdown)).toEqual({
      "--color-ground": "#F4F2EE",
      "--color-ink": "#17140F",
    });
  });

  it("ignores rows outside the color-role table", () => {
    const markdown = "| Role | fg | bg | border | Ratio |\n|---|---|---|---|---|";
    expect(parseColorTokens(markdown)).toEqual({});
  });
});
