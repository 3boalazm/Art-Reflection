/**
 * Property tests (09 GW-01): generated layouts never overlap, a group that
 * fits stays inside the wall, and the minimum wall width is the group's width
 * plus 20 cm on each side.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { boundingBox, clampToWall, isInsideWall, minWallWidth, moveItem, rectDistance, rectsOverlap, snap } from "./geometry";
import { anchorGroup, generateLayout, recenter, suggestFit } from "./layout";
import { getTemplate, LAYOUT_TEMPLATES } from "./templates";
import { WALL_LIMITS, type Piece, type Placed, type WallSpec } from "./types";
import { validateDesign } from "./validate";

const FREE_FLOWING = LAYOUT_TEMPLATES.filter((entry) => entry.generator !== "preset").map((entry) => entry.id);

const size = fc.record({ w: fc.integer({ min: 100, max: 900 }), h: fc.integer({ min: 100, max: 900 }) });

function pieces(maxLength: number) {
  return fc.array(size, { minLength: 1, maxLength }).map((sizes): Piece[] => sizes.map((outer, index) => ({ id: `p${index}`, outer })));
}

const wallArb: fc.Arbitrary<WallSpec> = fc
  .record({
    widthMm: fc.integer({ min: WALL_LIMITS.minWidthMm, max: WALL_LIMITS.maxWidthMm }),
    heightMm: fc.integer({ min: WALL_LIMITS.minHeightMm, max: WALL_LIMITS.maxHeightMm }),
    eyeLevelMm: fc.integer({ min: 0, max: 4000 }),
    clearanceMm: fc.integer({ min: 0, max: 600 }),
    furniture: fc.option(
      fc.record({
        type: fc.constantFrom("sofa" as const, "bed" as const, "desk" as const, "sideboard" as const, "console" as const),
        widthMm: fc.integer({ min: 400, max: 3000 }),
        heightMm: fc.integer({ min: 300, max: 1500 }),
        // Furniture can be dragged anywhere along the wall, even partly off it.
        centerXMm: fc.integer({ min: 0, max: WALL_LIMITS.maxWidthMm }),
      }),
      { nil: undefined },
    ),
  })
  .map(({ furniture, ...wall }) => (furniture ? { ...wall, colorHex: "#F5F5F2", furniture } : { ...wall, colorHex: "#F5F5F2" }));

function anyOverlap(items: Placed[]): boolean {
  return items.some((a, i) => items.some((b, j) => j > i && rectsOverlap(a, b)));
}

describe("generated layouts", () => {
  it("never overlap, never go negative, and keep at least the gap between any two pieces", () => {
    fc.assert(
      fc.property(fc.constantFrom(...FREE_FLOWING), pieces(20), fc.integer({ min: 0, max: 200 }), (templateId, input, gapMm) => {
        const group = generateLayout(templateId, input, { gapMm });

        expect(group.items).toHaveLength(input.length);
        expect(anyOverlap(group.items)).toBe(false);
        for (const item of group.items) {
          expect(Number.isInteger(item.xMm) && Number.isInteger(item.yMm)).toBe(true);
          expect(item.xMm).toBeGreaterThanOrEqual(0);
          expect(item.yMm).toBeGreaterThanOrEqual(0);
        }
        expect(boundingBox(group.items)).toEqual({ xMm: 0, yMm: 0, widthMm: group.widthMm, heightMm: group.heightMm });
        for (const [i, a] of group.items.entries()) {
          for (const b of group.items.slice(i + 1)) expect(rectDistance(a, b)).toBeGreaterThanOrEqual(gapMm);
        }
      }),
      { numRuns: 300 },
    );
  });

  it("are deterministic and keep every piece's id, size and slot order", () => {
    fc.assert(
      fc.property(fc.constantFrom(...LAYOUT_TEMPLATES.map((entry) => entry.id)), pieces(20), fc.integer({ min: 0, max: 200 }), (templateId, input, gapMm) => {
        const first = generateLayout(templateId, input, { gapMm });
        const second = generateLayout(templateId, structuredClone(input), { gapMm });
        expect(second).toEqual(first);
        expect(first.items.map((item) => ({ id: item.id, outer: item.outer }))).toEqual(input);
        expect(first.items.map((item) => item.slot)).toEqual(input.map((_, index) => index));
      }),
      { numRuns: 200 },
    );
  });

  it("never overlap in a preset when no piece is larger than its slot", () => {
    const eclectic = getTemplate("eclectic-5");
    if (eclectic?.generator !== "preset") throw new Error("eclectic-5 must be a preset");
    const fitting = fc.tuple(
      ...eclectic.slots.map((slot) => fc.record({ w: fc.integer({ min: 50, max: slot.outer.w }), h: fc.integer({ min: 50, max: slot.outer.h }) })),
    );

    fc.assert(
      fc.property(fitting, fc.integer({ min: 0, max: 200 }), (sizes, gapMm) => {
        const input = sizes.map((outer, index) => ({ id: `p${index}`, outer }));
        const group = generateLayout("eclectic-5", input, { gapMm });
        expect(anyOverlap(group.items)).toBe(false);
        expect(boundingBox(group.items)).toMatchObject({ xMm: 0, yMm: 0 });
        // Half-millimetre centres round, so a gap may lose 1 mm; it never closes.
        for (const [i, a] of group.items.entries()) {
          for (const b of group.items.slice(i + 1)) expect(rectDistance(a, b)).toBeGreaterThanOrEqual(eclectic.defaultGapMm - 1);
        }
      }),
      { numRuns: 200 },
    );
  });

  it("need a wall 20 cm wider than the group on each side", () => {
    fc.assert(
      fc.property(fc.constantFrom(...FREE_FLOWING), pieces(9), (templateId, input) => {
        const group = generateLayout(templateId, input, { gapMm: 60 });
        expect(minWallWidth(group)).toBe(group.widthMm + 400);
      }),
    );
  });
});

describe("anchorGroup", () => {
  it("keeps a group that fits inside the wall, without changing its shape", () => {
    fc.assert(
      fc.property(fc.constantFrom(...FREE_FLOWING), pieces(6), fc.integer({ min: 0, max: 120 }), wallArb, (templateId, input, gapMm, wall) => {
        const group = generateLayout(templateId, input, { gapMm });
        fc.pre(group.widthMm <= wall.widthMm && group.heightMm <= wall.heightMm);

        const items = anchorGroup(group, wall);
        for (const item of items) expect(isInsideWall(item, wall)).toBe(true);

        // One shared offset: the arrangement itself is untouched.
        const first = items[0];
        const origin = group.items[0];
        if (!first || !origin) throw new Error("a non-empty group has a first item");
        const dx = first.xMm - origin.xMm;
        const dy = first.yMm - origin.yMm;
        expect(Number.isInteger(dx) && Number.isInteger(dy)).toBe(true);
        expect(items).toEqual(group.items.map((item) => ({ ...item, xMm: item.xMm + dx, yMm: item.yMm + dy })));

        // And it raises no blocking layout issue.
        const blocking = validateDesign(items, wall).filter((entry) => entry.severity === "error");
        expect(blocking).toEqual([]);
      }),
      { numRuns: 300 },
    );
  });

  it("leaves the 50 mm margin on every side whenever the wall has room for it", () => {
    fc.assert(
      fc.property(pieces(4), wallArb, (input, wall) => {
        const group = generateLayout("grid-2x2", input, { gapMm: 60 });
        const margin = WALL_LIMITS.edgeMarginMm;
        fc.pre(group.widthMm + 2 * margin <= wall.widthMm && group.heightMm + 2 * margin <= wall.heightMm);

        const box = boundingBox(anchorGroup(group, wall));
        if (!box) throw new Error("a non-empty group has a bounding box");
        expect(box.xMm).toBeGreaterThanOrEqual(margin);
        expect(box.yMm).toBeGreaterThanOrEqual(margin);
        expect(box.xMm + box.widthMm).toBeLessThanOrEqual(wall.widthMm - margin);
        expect(box.yMm + box.heightMm).toBeLessThanOrEqual(wall.heightMm - margin);
      }),
      { numRuns: 200 },
    );
  });

  it("centres a group that is larger than the wall, so the overflow is even", () => {
    fc.assert(
      fc.property(pieces(6), wallArb, (input, wall) => {
        const group = generateLayout("center-line", input, { gapMm: 60 });
        fc.pre(group.widthMm > wall.widthMm);
        const box = boundingBox(anchorGroup(group, wall));
        if (!box) throw new Error("a non-empty group has a bounding box");
        const left = -box.xMm;
        const right = box.xMm + box.widthMm - wall.widthMm;
        expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
      }),
    );
  });

  it("recenter is idempotent", () => {
    fc.assert(
      fc.property(pieces(6), wallArb, fc.integer({ min: -3000, max: 3000 }), fc.integer({ min: -3000, max: 3000 }), (input, wall, dx, dy) => {
        const scattered = generateLayout("salon-7", input, { gapMm: 60 }).items.map((item) => ({ ...item, xMm: item.xMm + dx, yMm: item.yMm + dy }));
        const once = recenter(scattered, wall);
        expect(recenter(once, wall)).toBe(once);
      }),
    );
  });
});

describe("moveItem", () => {
  const fittingItem = wallArb.chain((wall) =>
    fc.record({
      wall: fc.constant(wall),
      item: fc.record({
        id: fc.constant("moving"),
        // Anywhere, including far outside the wall: a move must still land inside.
        xMm: fc.integer({ min: -10000, max: 10000 }),
        yMm: fc.integer({ min: -10000, max: 10000 }),
        outer: fc.record({ w: fc.integer({ min: 50, max: wall.widthMm }), h: fc.integer({ min: 50, max: wall.heightMm }) }),
      }),
    }),
  );
  const delta = fc.oneof(fc.integer({ min: -20000, max: 20000 }), fc.double({ min: -500, max: 500, noNaN: true }));

  it("never puts an item outside the wall, whatever the delta and the grid", () => {
    fc.assert(
      fc.property(fittingItem, delta, delta, fc.constantFrom(undefined, 1, 10, 50), (scene, dx, dy, snapMm) => {
        const other: Placed = { id: "other", xMm: 0, yMm: 0, outer: { w: 100, h: 100 } };
        const before = [scene.item, other];
        const after = moveItem(before, "moving", dx, dy, scene.wall, snapMm === undefined ? {} : { snapMm });

        const moved = after.find((item) => item.id === "moving");
        if (!moved) throw new Error("the moved item is still on the wall");
        expect(isInsideWall(moved, scene.wall)).toBe(true);
        expect(Number.isInteger(moved.xMm) && Number.isInteger(moved.yMm)).toBe(true);
        expect(moved.outer).toEqual(scene.item.outer);
        // The other piece is the very same object.
        expect(after.find((item) => item.id === "other")).toBe(other);
        expect(after).toHaveLength(2);
      }),
      { numRuns: 500 },
    );
  });

  it("lands on the grid unless a wall edge stops it first", () => {
    fc.assert(
      fc.property(fittingItem, delta, delta, (scene, dx, dy) => {
        const [moved] = moveItem([scene.item], "moving", dx, dy, scene.wall);
        if (!moved) throw new Error("the moved item is still on the wall");
        const maxX = scene.wall.widthMm - moved.outer.w;
        const maxY = scene.wall.heightMm - moved.outer.h;
        expect(moved.xMm % 10 === 0 || moved.xMm === maxX).toBe(true);
        expect(moved.yMm % 10 === 0 || moved.yMm === maxY).toBe(true);
      }),
      { numRuns: 300 },
    );
  });

  it("clampToWall is idempotent and snap lands on multiples of the step", () => {
    fc.assert(
      fc.property(fittingItem, fc.integer({ min: -100000, max: 100000 }), fc.constantFrom(10, 50), (scene, value, step) => {
        const once = clampToWall(scene.item, scene.wall);
        expect(clampToWall(once, scene.wall)).toBe(once);
        expect(isInsideWall(once, scene.wall)).toBe(true);
        expect(snap(value, step) % step === 0).toBe(true);
        expect(Math.abs(snap(value, step) - value)).toBeLessThanOrEqual(step / 2);
      }),
    );
  });
});

describe("suggestFit", () => {
  it("only says a layout fits when it is inside the wall with no blocking issue", () => {
    const sizesDown = (piece: Piece): Piece | null =>
      piece.outer.w > 200 && piece.outer.h > 200 ? { id: piece.id, outer: { w: Math.round(piece.outer.w * 0.7), h: Math.round(piece.outer.h * 0.7) } } : null;

    fc.assert(
      fc.property(fc.constantFrom(...LAYOUT_TEMPLATES.map((entry) => entry.id)), pieces(9), wallArb, fc.boolean(), (templateId, input, wall, offerSizes) => {
        const result = suggestFit(input, templateId, wall, offerSizes ? { gapMm: 60, smaller: sizesDown } : { gapMm: 60 });

        expect(result.items).toHaveLength(result.pieces.length);
        expect(result.pieces.length + result.removedIds.length).toBe(input.length);
        expect(result.gapMm).toBeLessThanOrEqual(60);
        expect(result.gapMm).toBeGreaterThanOrEqual(WALL_LIMITS.tightGapMm);

        const blocking = validateDesign(result.items, wall).filter((entry) => entry.severity === "error");
        if (result.fits) {
          expect(blocking).toEqual([]);
          for (const item of result.items) expect(isInsideWall(item, wall)).toBe(true);
        } else {
          expect(result.strategy).toBe("none");
          expect(result.pieces).toEqual(input);
          expect(blocking.length).toBeGreaterThan(0);
        }
      }),
      { numRuns: 200 },
    );
  });
});
