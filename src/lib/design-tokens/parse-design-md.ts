/**
 * Extracts `--color-*` token values from DESIGN.md's "Color roles" table,
 * so DS-01's drift test and the dev kit page read the one documented source
 * (CLAUDE.md: "Visual values come only from DESIGN.md tokens") instead of a
 * second, hand-copied list that could silently fall out of sync with it.
 * Pure: takes the markdown text as a string, touches no filesystem, so it is
 * trivial to unit-test on its own (CLAUDE.md "Code organization").
 */

export type ColorTokenMap = Record<string, string>;

// A table row naming a `--color-*` token, followed later in the row by a
// value in backticks — either a hex color (`#F4F2EE`, always the very next
// column) or a CSS expression (`color-mix(in oklab, var(--color-ink) 10%,
// transparent)`, one column further out for the two tokens whose middle
// column is an informal description instead — "ink at 10%" — rather than a
// value). The lazy `.*?` skips to whichever comes first, since every row has
// exactly one more backtick-wrapped span after the token's own.
const COLOR_TOKEN_ROW = /^\|\s*`(--color-[a-z0-9-]+)`.*?`([^`]+)`/;

export function parseColorTokens(markdown: string): ColorTokenMap {
  const tokens: ColorTokenMap = {};
  for (const rawLine of markdown.split("\n")) {
    const match = COLOR_TOKEN_ROW.exec(rawLine.trim());
    const name = match?.[1];
    const value = match?.[2];
    if (name && value) {
      tokens[name] = value.trim();
    }
  }
  return tokens;
}
