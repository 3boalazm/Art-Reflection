/**
 * Wall validation (04 §8). Errors block "Add the whole wall to cart"; warnings
 * and the height hint never do. Messages live here for reference: the UI copies
 * them into `src/messages/{en,ar}.json` (all of them go through the copywriter).
 */
import type { Bilingual } from "@/lib/types";

import { bottomOf, boundingBox, isInsideWall, rectDistance, rectsOverlap, rightOf } from "./geometry";
import { WALL_LIMITS, type FurnitureType, type Issue, type IssueCode, type IssueSeverity, type Placed, type WallSpec } from "./types";

/** How 04 §8 labels each rule. `prevented`: the interface stops it before it happens. */
export type IssueKind = "error" | "warning" | "hint" | "prevented";

export const ISSUE_KIND: Record<IssueCode, IssueKind> = {
  OVERLAP: "error",
  OUT_OF_WALL: "error",
  GROUP_LARGER_THAN_WALL: "error",
  UNAVAILABLE: "error",
  TIGHT_GAP: "warning",
  BEHIND_FURNITURE: "warning",
  HEIGHT_HINT: "hint",
  MAX_PIECES: "prevented",
};

/**
 * Two levels only: a hint does not block the cart, so it is a `warning`; a wall
 * that somehow holds more than 20 pieces must not reach the cart, so it is an `error`.
 */
export const ISSUE_SEVERITY: Record<IssueCode, IssueSeverity> = {
  OVERLAP: "error",
  OUT_OF_WALL: "error",
  GROUP_LARGER_THAN_WALL: "error",
  UNAVAILABLE: "error",
  TIGHT_GAP: "warning",
  BEHIND_FURNITURE: "warning",
  HEIGHT_HINT: "warning",
  MAX_PIECES: "error",
};

/** `{furniture}` in BEHIND_FURNITURE takes a noun from `FURNITURE_NOUNS`. */
export const ISSUE_MESSAGES: Record<IssueCode, Bilingual> = {
  OVERLAP: { en: "Two frames overlap. Move one to continue.", ar: "إطاران متداخلان. حرّك أحدهما للمتابعة." },
  OUT_OF_WALL: { en: "A frame is outside the wall. Move it back inside.", ar: "أحد الإطارات خارج حدود الحائط. أعِده إلى داخله." },
  GROUP_LARGER_THAN_WALL: {
    en: "This layout is larger than your wall. Try smaller sizes.",
    ar: "هذا التوزيع أكبر من حائطك. جرّب مقاسات أصغر.",
  },
  UNAVAILABLE: { en: "This piece is no longer available. Replace or remove it.", ar: "هذه القطعة لم تعد متاحة. استبدلها أو احذفها." },
  TIGHT_GAP: { en: "Frames closer than 2 cm can look crowded.", ar: "المسافة الأقل من 2 سم قد تبدو مزدحمة." },
  BEHIND_FURNITURE: { en: "This frame sits behind the {furniture}.", ar: "هذا الإطار يقع خلف {furniture}." },
  HEIGHT_HINT: {
    en: "Walls usually look best with the center about 145 cm from the floor.",
    ar: "يبدو الحائط غالبًا أفضل عندما يكون منتصف التكوين على ارتفاع 145 سم تقريبًا من الأرض.",
  },
  MAX_PIECES: { en: "A wall can hold up to 20 pieces.", ar: "يمكن أن يضم الحائط حتى 20 قطعة." },
};

export const FURNITURE_NOUNS: Record<FurnitureType, Bilingual> = {
  sofa: { en: "sofa", ar: "الكنبة" },
  bed: { en: "bed", ar: "السرير" },
  desk: { en: "desk", ar: "المكتب" },
  sideboard: { en: "sideboard", ar: "البوفيه" },
  console: { en: "console", ar: "الكونسول" },
};

/** The order issues come back in: blocking ones first. */
const CODE_ORDER: IssueCode[] = [
  "OVERLAP",
  "OUT_OF_WALL",
  "GROUP_LARGER_THAN_WALL",
  "UNAVAILABLE",
  "MAX_PIECES",
  "TIGHT_GAP",
  "BEHIND_FURNITURE",
  "HEIGHT_HINT",
];

function issue(code: IssueCode, itemIds: string[]): Issue {
  return { code, severity: ISSUE_SEVERITY[code], itemIds };
}

/** MAX_PIECES is "prevented": ask this before adding a piece instead of validating afterwards. */
export function canAddPiece(pieceCount: number): boolean {
  return pieceCount < WALL_LIMITS.maxPieces;
}

/** True when any issue stops "Add the whole wall to cart". */
export function blocksCart(issues: readonly Issue[]): boolean {
  return issues.some((entry) => entry.severity === "error");
}

/**
 * Checks pieces on a wall against every rule of 04 §8. One issue per
 * occurrence: per pair for OVERLAP and TIGHT_GAP, per piece for OUT_OF_WALL,
 * UNAVAILABLE and BEHIND_FURNITURE, and one for the whole arrangement
 * (empty `itemIds`) for GROUP_LARGER_THAN_WALL and HEIGHT_HINT. Issues come
 * back blocking first, each code in the order of `items`.
 *
 * - `unavailableIds` are piece ids the caller could not resolve (unpublished
 *   artwork or an unavailable configuration); the engine cannot know them.
 * - When the group is larger than the wall, OUT_OF_WALL is left out: no move
 *   can fix it, and GROUP_LARGER_THAN_WALL already says what does.
 * - MAX_PIECES lists the pieces past the 20th.
 */
export function validateDesign(
  items: readonly Placed[],
  wall: WallSpec,
  opts: { minGapMm?: number; unavailableIds?: readonly string[] } = {},
): Issue[] {
  if (items.length === 0) return [];
  const minGap = opts.minGapMm ?? WALL_LIMITS.tightGapMm;
  const found: Issue[] = [];

  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i];
      const b = items[j];
      if (!a || !b) continue;
      if (rectsOverlap(a, b)) found.push(issue("OVERLAP", [a.id, b.id]));
      // Touching frames (distance 0) are the tightest gap there is, not an overlap.
      else if (rectDistance(a, b) < minGap) found.push(issue("TIGHT_GAP", [a.id, b.id]));
    }
  }

  const bounds = boundingBox(items);
  const groupTooLarge = !!bounds && (bounds.widthMm > wall.widthMm || bounds.heightMm > wall.heightMm);
  if (groupTooLarge) found.push(issue("GROUP_LARGER_THAN_WALL", []));

  const unavailable = new Set(opts.unavailableIds ?? []);
  const { furniture } = wall;
  const furnitureTop = furniture ? wall.heightMm - furniture.heightMm : 0;
  const furnitureLeft = furniture ? furniture.centerXMm - furniture.widthMm / 2 : 0;
  const furnitureRight = furniture ? furniture.centerXMm + furniture.widthMm / 2 : 0;

  for (const item of items) {
    if (!groupTooLarge && !isInsideWall(item, wall)) found.push(issue("OUT_OF_WALL", [item.id]));
    if (unavailable.has(item.id)) found.push(issue("UNAVAILABLE", [item.id]));
    // Below the furniture's top and within its span (a piece beside the furniture is fine).
    if (furniture && bottomOf(item) > furnitureTop && item.xMm < furnitureRight && rightOf(item) > furnitureLeft) {
      found.push(issue("BEHIND_FURNITURE", [item.id]));
    }
  }

  if (items.length > WALL_LIMITS.maxPieces) {
    found.push(issue("MAX_PIECES", items.slice(WALL_LIMITS.maxPieces).map((item) => item.id)));
  }

  if (!furniture && bounds) {
    const centerY = bounds.yMm + bounds.heightMm / 2;
    const eyeLevelY = wall.heightMm - wall.eyeLevelMm;
    if (Math.abs(centerY - eyeLevelY) > WALL_LIMITS.heightHintMm) found.push(issue("HEIGHT_HINT", []));
  }

  // Stable sort: within a code, issues stay in the order they were found.
  return found.sort((a, b) => CODE_ORDER.indexOf(a.code) - CODE_ORDER.indexOf(b.code));
}
