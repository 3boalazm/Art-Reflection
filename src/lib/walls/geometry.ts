/**
 * Rect math for the wall canvas (04 §3, §7). Pure: every function returns new
 * values and never mutates its input.
 */
import type { Rect } from "@/lib/types";

import { WALL_LIMITS, type Bounds, type Placed, type WallItem, type WallSpec } from "./types";

/** A stored item plus its resolved outer size (from `resolveConfiguration()`), ready for the engine. */
export function toPlaced(item: Pick<WallItem, "id" | "xMm" | "yMm" | "slot">, outer: Rect): Placed {
  const placed: Placed = { id: item.id, xMm: item.xMm, yMm: item.yMm, outer: { w: outer.w, h: outer.h } };
  if (item.slot !== undefined) placed.slot = item.slot;
  return placed;
}

/** Rounds to the nearest multiple of `stepMm`. A step of 1 or less only rounds to whole millimetres. */
export function snap(valueMm: number, stepMm: number = WALL_LIMITS.snapMm): number {
  const step = Number.isFinite(stepMm) && stepMm > 1 ? stepMm : 1;
  // `+ 0` turns -0 into 0, so positions compare and serialize cleanly.
  return Math.round(valueMm / step) * step + 0;
}

export function rightOf(item: Placed): number {
  return item.xMm + item.outer.w;
}

export function bottomOf(item: Placed): number {
  return item.yMm + item.outer.h;
}

/** The smallest rect holding every item, or null for an empty wall. */
export function boundingBox(items: readonly Placed[]): Bounds | null {
  if (items.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const item of items) {
    minX = Math.min(minX, item.xMm);
    minY = Math.min(minY, item.yMm);
    maxX = Math.max(maxX, rightOf(item));
    maxY = Math.max(maxY, bottomOf(item));
  }
  return { xMm: minX, yMm: minY, widthMm: maxX - minX, heightMm: maxY - minY };
}

/** Free space between two rects on each axis. Negative means their projections overlap by that much. */
function separation(a: Placed, b: Placed): { dx: number; dy: number } {
  return {
    dx: Math.max(a.xMm, b.xMm) - Math.min(rightOf(a), rightOf(b)),
    dy: Math.max(a.yMm, b.yMm) - Math.min(bottomOf(a), bottomOf(b)),
  };
}

/** True when two outer rects share area. Rects that only touch along an edge do not overlap. */
export function rectsOverlap(a: Placed, b: Placed): boolean {
  const { dx, dy } = separation(a, b);
  return dx < 0 && dy < 0;
}

/** Shortest distance between two rects: 0 when they touch or overlap, corner to corner when diagonal. */
export function rectDistance(a: Placed, b: Placed): number {
  const { dx, dy } = separation(a, b);
  const x = Math.max(dx, 0);
  const y = Math.max(dy, 0);
  // sqrt of a sum (not Math.hypot) is correctly rounded everywhere, so client and server agree.
  return Math.sqrt(x * x + y * y);
}

export function isInsideWall(item: Placed, wall: Pick<WallSpec, "widthMm" | "heightMm">): boolean {
  return item.xMm >= 0 && item.yMm >= 0 && rightOf(item) <= wall.widthMm && bottomOf(item) <= wall.heightMm;
}

export function translate(items: readonly Placed[], dxMm: number, dyMm: number): Placed[] {
  return items.map((item) => ({ ...item, xMm: item.xMm + dxMm, yMm: item.yMm + dyMm }));
}

function clampAxis(pos: number, size: number, wallSize: number): number {
  // A piece larger than the wall cannot be inside it: centre it so the overflow is even.
  if (size > wallSize) return Math.round((wallSize - size) / 2);
  return Math.min(Math.max(Math.round(pos), 0), wallSize - size);
}

/** Moves a piece the shortest way back inside the wall. Returns the same object when nothing changes. */
export function clampToWall(item: Placed, wall: Pick<WallSpec, "widthMm" | "heightMm">): Placed {
  const xMm = clampAxis(item.xMm, item.outer.w, wall.widthMm);
  const yMm = clampAxis(item.yMm, item.outer.h, wall.heightMm);
  return xMm === item.xMm && yMm === item.yMm ? item : { ...item, xMm, yMm };
}

/**
 * Moves one piece by a delta, snaps the new position to the grid, then keeps it
 * inside the wall (the wall edge wins over the grid). Pass `snapMm: 1` to bypass
 * snapping (Alt-drag, Alt + arrow). Untouched pieces keep their identity, so a
 * per-piece selector does not re-render them; an unknown id returns `items` itself.
 */
export function moveItem(
  items: Placed[],
  id: string,
  dxMm: number,
  dyMm: number,
  wall: Pick<WallSpec, "widthMm" | "heightMm">,
  opts: { snapMm?: number } = {},
): Placed[] {
  const index = items.findIndex((item) => item.id === id);
  const current = items[index];
  if (!current) return items;
  const step = opts.snapMm ?? WALL_LIMITS.snapMm;
  const moved = clampToWall({ ...current, xMm: snap(current.xMm + dxMm, step), yMm: snap(current.yMm + dyMm, step) }, wall);
  if (moved.xMm === current.xMm && moved.yMm === current.yMm) return items;
  const next = items.slice();
  next[index] = moved;
  return next;
}

/** The free wall a group needs: its width plus 200 mm on each side (04 §6, 05 §5.6). */
export function minWallWidth(group: { widthMm: number }): number {
  return group.widthMm + 2 * WALL_LIMITS.sideClearanceMm;
}

/** The empty strip between two neighbouring pieces that face each other. */
export interface Gap {
  /** The left piece (axis `x`) or the upper piece (axis `y`). */
  aId: string;
  bId: string;
  /** `x`: side by side, the gap is horizontal. `y`: stacked, the gap is vertical. */
  axis: "x" | "y";
  gapMm: number;
  /** Where the gap starts and ends along `axis` (wall coordinates). */
  startMm: number;
  endMm: number;
  /** Middle of the stretch the two pieces share on the other axis: where a label sits. */
  crossMm: number;
  /** Another gap on the wall matches this one within the tolerance (04 §7 "Equal spacing"). */
  equal: boolean;
}

/**
 * Nearest-neighbour gaps: pairs of pieces that face each other (their
 * projections overlap on the other axis) with no third piece between them.
 * Overlapping pairs have no gap and diagonal pairs do not face each other;
 * `rectDistance` covers those.
 */
export function gapsBetween(items: readonly Placed[], opts: { toleranceMm?: number } = {}): Gap[] {
  const tolerance = opts.toleranceMm ?? WALL_LIMITS.equalGapToleranceMm;
  const gaps: Gap[] = [];

  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const first = items[i];
      const second = items[j];
      if (!first || !second) continue;
      const { dx, dy } = separation(first, second);
      if ((dx >= 0) === (dy >= 0)) continue; // overlapping (both negative) or diagonal (neither)

      const axis = dx >= 0 ? "x" : "y";
      const firstLeads = axis === "x" ? first.xMm <= second.xMm : first.yMm <= second.yMm;
      const a = firstLeads ? first : second;
      const b = firstLeads ? second : first;

      // The corridor between the two pieces, as a rect in wall coordinates.
      const corridor: Placed =
        axis === "x"
          ? {
              id: "",
              xMm: rightOf(a),
              yMm: Math.max(a.yMm, b.yMm),
              outer: { w: dx, h: -dy },
            }
          : {
              id: "",
              xMm: Math.max(a.xMm, b.xMm),
              yMm: bottomOf(a),
              outer: { w: -dx, h: dy },
            };
      const blocked = items.some((other) => other !== a && other !== b && rectsOverlap(other, corridor));
      if (blocked) continue;

      gaps.push({
        aId: a.id,
        bId: b.id,
        axis,
        gapMm: axis === "x" ? dx : dy,
        startMm: axis === "x" ? corridor.xMm : corridor.yMm,
        endMm: axis === "x" ? rightOf(corridor) : bottomOf(corridor),
        crossMm: Math.round(axis === "x" ? corridor.yMm + corridor.outer.h / 2 : corridor.xMm + corridor.outer.w / 2),
        equal: false,
      });
    }
  }

  return gaps.map((gap, index) => ({
    ...gap,
    equal: gaps.some((other, otherIndex) => otherIndex !== index && Math.abs(other.gapMm - gap.gapMm) <= tolerance),
  }));
}
