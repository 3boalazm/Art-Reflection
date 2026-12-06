/**
 * Test-only fixtures: the seed outer sizes of 06 §10, so tests can speak in
 * real products without importing the pricing module. Not exported from the barrel.
 */
import type { Rect } from "@/lib/types";

import type { LayoutTemplate } from "./templates";
import type { Piece, Placed, WallSpec } from "./types";

/** Portrait outer sizes with the seed frame profiles: framed, and framed with a mount. */
const SEED_OUTER: Record<string, { framed: Rect; mounted: Rect }> = {
  A4: { framed: { w: 250, h: 337 }, mounted: { w: 337, h: 460 } },
  A3: { framed: { w: 337, h: 460 }, mounted: { w: 460, h: 634 } },
  A2: { framed: { w: 460, h: 634 }, mounted: { w: 634, h: 881 } },
};

export function piece(id: string, w: number, h: number): Piece {
  return { id, outer: { w, h } };
}

export function placed(id: string, xMm: number, yMm: number, w: number, h: number): Placed {
  return { id, xMm, yMm, outer: { w, h } };
}

/** The pieces a template starts with, at their seed outer sizes. */
export function defaultPieces(template: LayoutTemplate): Piece[] {
  return template.slots.map((slot) => {
    const sizes = SEED_OUTER[slot.size];
    if (!sizes) throw new Error(`No seed size for ${slot.size}`);
    const portrait = slot.mounted ? sizes.mounted : sizes.framed;
    const outer = slot.orientation === "portrait" ? portrait : { w: portrait.h, h: portrait.w };
    return { id: `p${slot.slot}`, outer };
  });
}

/** Three A3 prints with oak frames and white mounts: the blueprint's worked trio. */
export function trioPieces(): Piece[] {
  return [piece("a", 460, 634), piece("b", 460, 634), piece("c", 460, 634)];
}

/** The living-room preset without its sofa. */
export const BARE_WALL: WallSpec = {
  widthMm: 4000,
  heightMm: 2800,
  colorHex: "#F5F5F2",
  eyeLevelMm: 1450,
  clearanceMm: 200,
};

/** The living-room preset: a 220 × 85 cm sofa centred on a 400 × 280 cm wall. */
export const SOFA_WALL: WallSpec = {
  ...BARE_WALL,
  furniture: { type: "sofa", widthMm: 2200, heightMm: 850, centerXMm: 2000 },
};
