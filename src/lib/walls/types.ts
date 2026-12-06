/**
 * Wall Studio layout engine: shared types and limits (04 §2, §3, §6, §8).
 *
 * Geometry rules (04 §3): integer millimetres, origin at the wall's top-left,
 * x grows right, y grows down, the floor is at `y = wall.heightMm`. A position
 * is the top-left corner of a piece's outer (framed) rect. Physical space
 * never mirrors in Arabic (D14), so nothing here knows about text direction.
 *
 * The engine is decoupled from pricing: it is handed outer sizes and never
 * computes a frame size itself (those come from `resolveConfiguration()`).
 */
import { z } from "zod";

import type { Rect } from "@/lib/types";

export type FurnitureType = "sofa" | "bed" | "desk" | "sideboard" | "console";

export type Orientation = "portrait" | "landscape";

export interface WallFurniture {
  type: FurnitureType;
  widthMm: number;
  /** Height above the floor: the furniture's top is at `wall.heightMm - heightMm`. */
  heightMm: number;
  /** Centre of the furniture, measured from the wall's left edge. */
  centerXMm: number;
}

export interface WallSpec {
  widthMm: number;
  heightMm: number;
  colorHex: string;
  /** Height of the arrangement's centre above the floor when there is no furniture. */
  eyeLevelMm: number;
  /** Space between the furniture's top and the arrangement's bottom. */
  clearanceMm: number;
  furniture?: WallFurniture;
}

/** A piece to lay out: an id and its final framed size. Array order is slot order. */
export interface Piece {
  id: string;
  outer: Rect;
}

/** A piece at a position: the top-left corner of its outer rect. */
export interface Placed {
  id: string;
  xMm: number;
  yMm: number;
  outer: Rect;
  /** Template slot, when a template placed it. */
  slot?: number;
}

export interface Bounds {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

/** A generated arrangement in its own coordinates: its bounding box starts at (0, 0). */
export interface LayoutGroup {
  widthMm: number;
  heightMm: number;
  items: Placed[];
}

export type IssueCode =
  | "OVERLAP"
  | "OUT_OF_WALL"
  | "GROUP_LARGER_THAN_WALL"
  | "UNAVAILABLE"
  | "TIGHT_GAP"
  | "BEHIND_FURNITURE"
  | "HEIGHT_HINT"
  | "MAX_PIECES";

/** `error` blocks "Add the whole wall to cart"; `warning` never does (04 §8). */
export type IssueSeverity = "error" | "warning";

export interface Issue {
  code: IssueCode;
  severity: IssueSeverity;
  /** The pieces involved. Empty when the issue is about the whole arrangement. */
  itemIds: string[];
}

/**
 * Every number the blueprint gives for walls. Custom walls are 100–800 cm wide
 * and 200–400 cm high in 1 cm steps (04 §5); the rest is 04 §2, §6, §7, §8.
 */
export const WALL_LIMITS = {
  minWidthMm: 1000,
  maxWidthMm: 8000,
  minHeightMm: 2000,
  maxHeightMm: 4000,
  /** Custom wall sizes move in 1 cm steps. */
  sizeStepMm: 10,
  maxPieces: 20,
  /** Drag snapping grid; also the plain arrow-key step. */
  snapMm: 10,
  /** Shift + arrow. */
  nudgeLargeMm: 50,
  /** Alt + arrow. */
  nudgeFineMm: 1,
  defaultGapMm: 60,
  defaultEyeLevelMm: 1450,
  defaultClearanceMm: 200,
  /** Anchoring keeps the group this far inside the wall's edges when it can. */
  edgeMarginMm: 50,
  /** Free wall a group needs on each side to look right (`minWallWidth`). */
  sideClearanceMm: 200,
  /** Neighbours closer than this raise TIGHT_GAP. */
  tightGapMm: 20,
  /** Without furniture, a group centre further than this from eye level raises HEIGHT_HINT. */
  heightHintMm: 400,
  /** Two gaps within this of each other count as equal spacing. */
  equalGapToleranceMm: 2,
  /** A group between these shares of the furniture's width "usually looks right". */
  furnitureFitMinBps: 5500,
  furnitureFitMaxBps: 8000,
} as const;

/** Positions are bounded only to keep nonsense out: no wall is wider than 8 m. */
const POSITION_LIMIT_MM = 20000;

// ---- The stored document (06 §5 "Wall design", schemaVersion 1) ----

const mm = (min: number, max: number) => z.int().min(min).max(max);

const FurnitureSchema = z.strictObject({
  type: z.enum(["sofa", "bed", "desk", "sideboard", "console"]),
  widthMm: mm(1, WALL_LIMITS.maxWidthMm),
  heightMm: mm(1, WALL_LIMITS.maxHeightMm),
  centerXMm: mm(0, WALL_LIMITS.maxWidthMm),
});

const WallSchema = z.strictObject({
  widthMm: mm(WALL_LIMITS.minWidthMm, WALL_LIMITS.maxWidthMm),
  heightMm: mm(WALL_LIMITS.minHeightMm, WALL_LIMITS.maxHeightMm),
  // Six digits: what the presets and a colour picker produce.
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  eyeLevelMm: mm(0, WALL_LIMITS.maxHeightMm),
  clearanceMm: mm(0, WALL_LIMITS.maxHeightMm),
  furniture: FurnitureSchema.optional(),
});

/**
 * Size, frame and mount are reference-data codes, checked elsewhere against the
 * live catalogue (an unknown code becomes an UNAVAILABLE piece, not a rejected
 * design), so they are only bounded here.
 */
const code = z.string().min(1).max(32);

const WallItemSchema = z.strictObject({
  /** Stable within the design (nanoid). */
  id: z.string().min(1).max(64),
  /** Customer-facing payloads never carry internal numeric ids, so the artwork is named by its slug. */
  artworkSlug: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  config: z.strictObject({ size: code, frame: code.nullable(), mount: code.nullable() }),
  // A group larger than its wall is centred, so a saved position can be negative.
  xMm: mm(-POSITION_LIMIT_MM, POSITION_LIMIT_MM),
  yMm: mm(-POSITION_LIMIT_MM, POSITION_LIMIT_MM),
  slot: z.int().min(0).max(99).optional(),
});

/**
 * Strict: unknown fields are rejected at every level, and a wall holds at most
 * 20 pieces with unique ids. The P2.1 `wall.photo` field is not part of v1 here.
 */
export const WallDesignSchema = z.strictObject({
  schemaVersion: z.literal(1),
  title: z.string().max(120).optional(),
  wall: WallSchema,
  layout: z.strictObject({
    template: z.string().min(1).max(64),
    gapMm: mm(0, 1000),
    mode: z.enum(["template", "free"]),
  }),
  items: z
    .array(WallItemSchema)
    .max(WALL_LIMITS.maxPieces)
    .refine((items) => new Set(items.map((item) => item.id)).size === items.length, { message: "Item ids must be unique" }),
});

export type WallDesign = z.infer<typeof WallDesignSchema>;
export type WallItem = z.infer<typeof WallItemSchema>;
