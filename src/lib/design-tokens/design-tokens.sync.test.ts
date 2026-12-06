import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { contrastRatio } from "./contrast";
import { parseColorTokens } from "./parse-design-md";

/**
 * DS-01: "Lint refuses raw colors outside the tokens" guards components;
 * this test guards the other direction — that `DESIGN.md` (CLAUDE.md's
 * single source of visual values) and `src/styles/globals.css`'s `@theme`
 * block never drift apart. A literal-text check, deliberately not a second
 * hand-written values list: every value asserted here is read from
 * DESIGN.md itself at test time, so changing one file without the other
 * fails here instead of silently shipping a documented value nobody wired
 * in (or a wired value nobody documented).
 */

const designMd = readFileSync(path.join(process.cwd(), "DESIGN.md"), "utf-8");
const globalsCss = readFileSync(path.join(process.cwd(), "src/styles/globals.css"), "utf-8");

describe("DESIGN.md color tokens stay wired into globals.css", () => {
  const colorTokens = parseColorTokens(designMd);

  it("finds the color-role table (a change to its format would silently empty this)", () => {
    expect(Object.keys(colorTokens).length).toBeGreaterThanOrEqual(14);
  });

  it.each(Object.entries(colorTokens))("%s's documented value (%s) appears in globals.css's @theme block", (_token, value) => {
    // DESIGN.md writes hex digits uppercase, globals.css lowercase — same
    // color, different case; compare case-insensitively rather than
    // demanding one file match the other's formatting convention.
    expect(globalsCss.toLowerCase()).toContain(value.toLowerCase());
  });
});

describe("DESIGN.md's other confirmed tokens stay wired into globals.css", () => {
  it.each(Array.from(designMd.matchAll(/`(--radius-[a-z]+)`\s+(\d+px)/g), (m) => [m[1], m[2]] as const))(
    "%s's documented value (%s) appears in globals.css",
    (name, value) => {
      expect(globalsCss).toContain(`${name}: ${value}`);
    },
  );

  it.each(Array.from(designMd.matchAll(/`(--ease-[a-z-]+): ([^`]+)`/g), (m) => [m[1], m[2]] as const))(
    "%s's documented value (%s) appears in globals.css",
    (name, value) => {
      expect(globalsCss).toContain(`${name}: ${value}`);
    },
  );

  it.each(Array.from(designMd.matchAll(/`(--shadow-[a-z]+)`\s+`([^`]+)`/g), (m) => [m[1], m[2]] as const))(
    "%s's documented value (%s) appears in globals.css",
    (name, value) => {
      expect(globalsCss).toContain(`${name}: ${value}`);
    },
  );
});

describe("every text/control token pair meets WCAG AA", () => {
  const tokens = parseColorTokens(designMd);
  const hex = (role: string): string => {
    const value = tokens[`--color-${role}`];
    if (!value || !value.startsWith("#")) {
      throw new Error(`--color-${role} is not a plain hex value in DESIGN.md's color table`);
    }
    return value;
  };

  // Body text and controls need >= 4.5:1 (WCAG 2.2 AA). `ink-3` is
  // documented as "large text / UI only, not small text" (DESIGN.md), and
  // the terracotta accent on dark is reserved for the oversized hero word;
  // those two pairs use the 3:1 large-text minimum.
  const AA_BODY = 4.5;
  const AA_LARGE_TEXT = 3;

  it.each([
    ["ink", "ground", AA_BODY],
    ["ink", "surface", AA_BODY],
    ["ink-2", "ground", AA_BODY],
    ["ink-2", "surface", AA_BODY],
    ["ink-3", "ground", AA_LARGE_TEXT],
    ["accent", "dark", AA_LARGE_TEXT],
    ["on-accent", "accent", AA_BODY],
    ["on-dark", "dark", AA_BODY],
    ["on-dark", "dark-surface", AA_BODY],
    ["on-dark-muted", "dark", AA_BODY],
    ["on-dark-muted", "dark-surface", AA_BODY],
  ] as const)("--color-%s on --color-%s is at least %s:1", (fg, bg, minRatio) => {
    expect(contrastRatio(hex(fg), hex(bg))).toBeGreaterThanOrEqual(minRatio);
  });
});
