/**
 * Shared, framework-free primitives used across domain modules.
 * Lengths are integer millimetres, money is integer piasters, percentages
 * are basis points (CLAUDE.md "Money, units, prices").
 */

export type AppLocale = "en" | "ar";

/** A value that exists in both languages. Neither falls back to the other (06 §1). */
export type Bilingual = { en: string; ar: string };

/** Width and height in millimetres. */
export type Rect = { w: number; h: number };

export type Result<T, E extends string> = { ok: true; value: T } | { ok: false; error: E };
