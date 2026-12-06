import { describe, expect, it } from "vitest";

import {
  bottomOf,
  boundingBox,
  clampToWall,
  gapsBetween,
  isInsideWall,
  minWallWidth,
  moveItem,
  rectDistance,
  rectsOverlap,
  rightOf,
  snap,
  toPlaced,
  translate,
} from "./geometry";
import { BARE_WALL, placed } from "./test-fixtures";

describe("snap", () => {
  it("rounds to the 10 mm grid by default", () => {
    expect(snap(14)).toBe(10);
    expect(snap(15)).toBe(20);
    expect(snap(1234)).toBe(1230);
  });

  it("takes another step (Shift + arrow moves 50 mm)", () => {
    expect(snap(124, 50)).toBe(100);
    expect(snap(125, 50)).toBe(150);
  });

  it("only rounds to whole millimetres for a step of 1 or less", () => {
    expect(snap(12.4, 1)).toBe(12);
    expect(snap(12.6, 0)).toBe(13);
    expect(snap(12.6, -10)).toBe(13);
    expect(snap(12.6, Number.NaN)).toBe(13);
  });

  it("handles negative values and never returns -0", () => {
    expect(snap(-14)).toBe(-10);
    expect(snap(-16)).toBe(-20);
    expect(Object.is(snap(-4), 0)).toBe(true);
  });
});

describe("boundingBox", () => {
  it("is null for an empty wall", () => {
    expect(boundingBox([])).toBeNull();
  });

  it("is the piece itself for one piece", () => {
    expect(boundingBox([placed("a", 100, 200, 460, 634)])).toEqual({ xMm: 100, yMm: 200, widthMm: 460, heightMm: 634 });
  });

  it("holds every piece", () => {
    const box = boundingBox([placed("a", 100, 200, 300, 400), placed("b", -50, 500, 100, 300), placed("c", 600, 0, 200, 100)]);
    expect(box).toEqual({ xMm: -50, yMm: 0, widthMm: 850, heightMm: 800 });
  });
});

describe("rectsOverlap and rectDistance", () => {
  const a = placed("a", 0, 0, 100, 100);

  it("sees shared area as an overlap", () => {
    expect(rectsOverlap(a, placed("b", 99, 99, 100, 100))).toBe(true);
    expect(rectsOverlap(a, placed("b", 20, 20, 10, 10))).toBe(true);
  });

  it("does not count touching edges or corners as an overlap", () => {
    expect(rectsOverlap(a, placed("b", 100, 0, 100, 100))).toBe(false);
    expect(rectsOverlap(a, placed("b", 100, 100, 100, 100))).toBe(false);
  });

  it("measures the free strip between facing rects", () => {
    expect(rectDistance(a, placed("b", 160, 0, 100, 100))).toBe(60);
    expect(rectDistance(a, placed("b", 30, 145, 100, 100))).toBe(45);
  });

  it("measures corner to corner for diagonal rects", () => {
    expect(rectDistance(a, placed("b", 130, 140, 100, 100))).toBe(50);
  });

  it("is 0 for touching or overlapping rects, in either order", () => {
    const touching = placed("b", 100, 0, 100, 100);
    expect(rectDistance(a, touching)).toBe(0);
    expect(rectDistance(touching, a)).toBe(0);
    expect(rectDistance(a, placed("b", 50, 50, 100, 100))).toBe(0);
  });
});

describe("clampToWall", () => {
  it("returns the same object when the piece is already inside", () => {
    const item = placed("a", 100, 100, 460, 634);
    expect(clampToWall(item, BARE_WALL)).toBe(item);
  });

  it("pulls a piece back from every edge", () => {
    expect(clampToWall(placed("a", -30, -40, 460, 634), BARE_WALL)).toMatchObject({ xMm: 0, yMm: 0 });
    expect(clampToWall(placed("a", 3900, 2700, 460, 634), BARE_WALL)).toMatchObject({ xMm: 3540, yMm: 2166 });
  });

  it("keeps the id, outer size and slot", () => {
    const item = { ...placed("a", -30, 100, 460, 634), slot: 2 };
    expect(clampToWall(item, BARE_WALL)).toEqual({ id: "a", xMm: 0, yMm: 100, outer: { w: 460, h: 634 }, slot: 2 });
  });

  it("centres a piece that is larger than the wall", () => {
    const wall = { widthMm: 400, heightMm: 2800 };
    expect(clampToWall(placed("a", 900, 100, 460, 634), wall)).toMatchObject({ xMm: -30, yMm: 100 });
  });
});

describe("moveItem", () => {
  const items = [placed("a", 100, 100, 460, 634), placed("b", 700, 100, 460, 634)];

  it("moves one piece and snaps it to the 10 mm grid", () => {
    const next = moveItem(items, "a", 23, -4, BARE_WALL);
    expect(next[0]).toMatchObject({ id: "a", xMm: 120, yMm: 100 });
  });

  it("snaps a piece that sat off the grid", () => {
    const next = moveItem([placed("a", 123, 127, 100, 100)], "a", 10, 10, BARE_WALL);
    expect(next[0]).toMatchObject({ xMm: 130, yMm: 140 });
  });

  it("moves by exact millimetres when snapping is bypassed", () => {
    const next = moveItem(items, "a", 3, -1, BARE_WALL, { snapMm: 1 });
    expect(next[0]).toMatchObject({ xMm: 103, yMm: 99 });
  });

  it("takes a coarser grid", () => {
    const next = moveItem(items, "a", 30, 0, BARE_WALL, { snapMm: 50 });
    expect(next[0]).toMatchObject({ xMm: 150, yMm: 100 });
  });

  it("stops at the wall's edges", () => {
    expect(moveItem(items, "a", -5000, -5000, BARE_WALL)[0]).toMatchObject({ xMm: 0, yMm: 0 });
    expect(moveItem(items, "a", 9000, 9000, BARE_WALL)[0]).toMatchObject({ xMm: 3540, yMm: 2166 });
  });

  it("lets the wall's edge win over the grid", () => {
    const wall = { widthMm: 1005, heightMm: 2003 };
    const next = moveItem([placed("a", 0, 0, 100, 100)], "a", 2000, 5000, wall);
    expect(next[0]).toMatchObject({ xMm: 905, yMm: 1903 });
  });

  it("never mutates its input and keeps untouched pieces identical", () => {
    const before = structuredClone(items);
    const next = moveItem(items, "a", 50, 50, BARE_WALL);
    expect(items).toEqual(before);
    expect(next).not.toBe(items);
    expect(next[0]).not.toBe(items[0]);
    expect(next[1]).toBe(items[1]);
  });

  it("returns the same array for an unknown id or a move that changes nothing", () => {
    expect(moveItem(items, "missing", 50, 50, BARE_WALL)).toBe(items);
    expect(moveItem(items, "a", 0, 0, BARE_WALL)).toBe(items);
    expect(moveItem(items, "a", 4, -4, BARE_WALL)).toBe(items);
  });
});

describe("minWallWidth", () => {
  it("adds 200 mm on each side: the 150 cm trio needs a 190 cm wall", () => {
    expect(minWallWidth({ widthMm: 1500 })).toBe(1900);
  });
});

describe("gapsBetween", () => {
  it("finds the gaps between neighbours in a row", () => {
    const row = [placed("a", 0, 0, 460, 634), placed("b", 520, 0, 460, 634), placed("c", 1040, 0, 460, 634)];
    expect(gapsBetween(row)).toEqual([
      { aId: "a", bId: "b", axis: "x", gapMm: 60, startMm: 460, endMm: 520, crossMm: 317, equal: true },
      { aId: "b", bId: "c", axis: "x", gapMm: 60, startMm: 980, endMm: 1040, crossMm: 317, equal: true },
    ]);
  });

  it("skips a pair with another piece between them", () => {
    const row = [placed("a", 0, 0, 100, 100), placed("c", 400, 0, 100, 100), placed("b", 200, 0, 100, 100)];
    expect(gapsBetween(row).map((gap) => `${gap.aId}-${gap.bId}`)).toEqual(["a-b", "b-c"]);
  });

  it("orders each pair left to right and top to bottom whatever the input order", () => {
    const stack = [placed("low", 0, 500, 300, 300), placed("high", 50, 0, 300, 300)];
    expect(gapsBetween(stack)).toEqual([
      { aId: "high", bId: "low", axis: "y", gapMm: 200, startMm: 300, endMm: 500, crossMm: 175, equal: false },
    ]);
  });

  it("marks gaps as equal only within the tolerance", () => {
    const row = [placed("a", 0, 0, 100, 100), placed("b", 160, 0, 100, 100), placed("c", 322, 0, 100, 100), placed("d", 500, 0, 100, 100)];
    expect(gapsBetween(row).map((gap) => [gap.gapMm, gap.equal])).toEqual([
      [60, true],
      [62, true],
      [78, false],
    ]);
    expect(gapsBetween(row, { toleranceMm: 0 }).every((gap) => !gap.equal)).toBe(true);
  });

  it("reports a gap of 0 for touching pieces", () => {
    expect(gapsBetween([placed("a", 0, 0, 100, 100), placed("b", 100, 0, 100, 100)])[0]).toMatchObject({ gapMm: 0, axis: "x" });
  });

  it("has nothing to say about overlapping or diagonal pairs", () => {
    expect(gapsBetween([placed("a", 0, 0, 100, 100), placed("b", 50, 50, 100, 100)])).toEqual([]);
    expect(gapsBetween([placed("a", 0, 0, 100, 100), placed("b", 150, 150, 100, 100)])).toEqual([]);
    expect(gapsBetween([placed("a", 0, 0, 100, 100)])).toEqual([]);
  });
});

describe("small helpers", () => {
  it("rightOf and bottomOf give the far edges", () => {
    const item = placed("a", 100, 200, 460, 634);
    expect(rightOf(item)).toBe(560);
    expect(bottomOf(item)).toBe(834);
  });

  it("isInsideWall accepts a piece flush with the edges and rejects one past them", () => {
    expect(isInsideWall(placed("a", 0, 0, 4000, 2800), BARE_WALL)).toBe(true);
    expect(isInsideWall(placed("a", 1, 0, 4000, 2800), BARE_WALL)).toBe(false);
    expect(isInsideWall(placed("a", -1, 0, 100, 100), BARE_WALL)).toBe(false);
    expect(isInsideWall(placed("a", 0, 2701, 100, 100), BARE_WALL)).toBe(false);
  });

  it("translate shifts every piece without touching the input", () => {
    const items = [placed("a", 0, 0, 100, 100), placed("b", 160, 0, 100, 100)];
    expect(translate(items, 10, -20).map((item) => [item.xMm, item.yMm])).toEqual([
      [10, -20],
      [170, -20],
    ]);
    expect(items[0]).toMatchObject({ xMm: 0, yMm: 0 });
  });

  it("toPlaced joins a stored item with its resolved outer size", () => {
    expect(toPlaced({ id: "a", xMm: 10, yMm: 20, slot: 1 }, { w: 460, h: 634 })).toEqual({
      id: "a",
      xMm: 10,
      yMm: 20,
      outer: { w: 460, h: 634 },
      slot: 1,
    });
    expect(toPlaced({ id: "a", xMm: 10, yMm: 20 }, { w: 460, h: 634 })).not.toHaveProperty("slot");
  });
});
