import { describe, expect, it } from "vitest";

import { fromPriceMinor } from "@/lib/pricing/resolve";
import { seedReferenceData } from "@/lib/pricing/seed-reference";
import { rectsOverlap } from "@/lib/walls";

import { composeWall } from "./compose";
import { toArtworkRef } from "./refs";
import { seedArtworks } from "./seed-catalog";

const works = [...seedArtworks]
  .sort((a, b) => a.curatorRank - b.curatorRank)
  .map((artwork) => ({ ...artwork, fromPriceMinor: fromPriceMinor(toArtworkRef(artwork), seedReferenceData) }));

describe("composeWall", () => {
  it("fills a template with distinct works that fit each slot's orientation", () => {
    const wall = composeWall("eclectic-5", works, seedReferenceData);
    expect(wall).not.toBeNull();
    expect(wall!.pieces).toHaveLength(5);
    expect(new Set(wall!.pieces.map((piece) => piece.artwork.slug)).size).toBe(5);
    expect(wall!.pieces.map((piece) => piece.artwork.orientation)).toEqual([
      "portrait",
      "landscape",
      "landscape",
      "portrait",
      "portrait",
    ]);
  });

  it("places every piece inside the group without overlap", () => {
    const wall = composeWall("grid-2x2", works, seedReferenceData)!;
    for (const piece of wall.pieces) {
      expect(piece.xMm).toBeGreaterThanOrEqual(0);
      expect(piece.yMm).toBeGreaterThanOrEqual(0);
      expect(piece.xMm + piece.outer.w).toBeLessThanOrEqual(wall.widthMm);
      expect(piece.yMm + piece.outer.h).toBeLessThanOrEqual(wall.heightMm);
    }
    const placed = wall.pieces.map((piece, index) => ({ id: String(index), xMm: piece.xMm, yMm: piece.yMm, outer: piece.outer }));
    for (let a = 0; a < placed.length; a += 1) {
      for (let b = a + 1; b < placed.length; b += 1) {
        expect(rectsOverlap(placed[a]!, placed[b]!)).toBe(false);
      }
    }
  });

  it("skips excluded works and answers null when it cannot fill the template", () => {
    const first = composeWall("trio", works, seedReferenceData)!;
    const exclude = new Set(first.pieces.map((piece) => piece.artwork.slug));
    const second = composeWall("trio", works, seedReferenceData, { exclude })!;
    expect(second.pieces.some((piece) => exclude.has(piece.artwork.slug))).toBe(false);
    expect(composeWall("trio", works.slice(0, 1), seedReferenceData)).toBeNull();
    expect(composeWall("nope", works, seedReferenceData)).toBeNull();
  });
});
