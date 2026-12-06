import { describe, expect, it } from "vitest";

import { boundingBox, gapsBetween, minWallWidth, rectDistance, rectsOverlap } from "./geometry";
import { anchorGroup, anchorOffset, generateLayout, layoutWithTemplate, recenter, sizingGuidance, suggestFit } from "./layout";
import { getTemplate, LAYOUT_TEMPLATES, type LayoutTemplate } from "./templates";
import { BARE_WALL, defaultPieces, piece, placed, SOFA_WALL, trioPieces } from "./test-fixtures";
import type { LayoutGroup, Piece, Placed, WallSpec } from "./types";
import { validateDesign } from "./validate";

function template(id: string): LayoutTemplate {
  const found = getTemplate(id);
  if (!found) throw new Error(`No template ${id}`);
  return found;
}

function anyOverlap(items: Placed[]): boolean {
  return items.some((a, i) => items.some((b, j) => j > i && rectsOverlap(a, b)));
}

function centerX(item: Placed): number {
  return item.xMm + item.outer.w / 2;
}

function centerY(item: Placed): number {
  return item.yMm + item.outer.h / 2;
}

function at(group: LayoutGroup, index: number): Placed {
  const item = group.items[index];
  if (!item) throw new Error(`No item ${index}`);
  return item;
}

describe("every template with its default pieces", () => {
  // Group sizes at the 60 mm default gap, from the seed outer sizes (06 §10).
  const expected: Record<string, [widthMm: number, heightMm: number]> = {
    solo: [634, 881],
    duo: [734, 460],
    trio: [1500, 634],
    "center-line": [1874, 634],
    "grid-2x2": [734, 980],
    "grid-2x3": [870, 734],
    "grid-3x3": [870, 1131],
    ladder: [460, 734],
    "eclectic-5": [1500, 734],
    "salon-7": [1477, 944],
  };

  it.each(LAYOUT_TEMPLATES.map((entry) => [entry.id, entry] as const))("%s lays out cleanly", (id, entry) => {
    const pieces = defaultPieces(entry);
    const group = generateLayout(id, pieces, { gapMm: 60 });

    // Right count, in slot order, sizes untouched.
    expect(group.items.map((item) => item.id)).toEqual(pieces.map((p) => p.id));
    expect(group.items.map((item) => item.slot)).toEqual(pieces.map((_, index) => index));
    expect(group.items.map((item) => item.outer)).toEqual(pieces.map((p) => p.outer));

    // Whole millimetres, no overlaps, bounding box at the origin.
    expect(group.items.every((item) => Number.isInteger(item.xMm) && Number.isInteger(item.yMm))).toBe(true);
    expect(anyOverlap(group.items)).toBe(false);
    expect(boundingBox(group.items)).toEqual({ xMm: 0, yMm: 0, widthMm: group.widthMm, heightMm: group.heightMm });
    expect([group.widthMm, group.heightMm]).toEqual(expected[id]);

    // Exact gaps: nothing closer than the gap, and every neighbour that should be at the gap is.
    for (const [i, a] of group.items.entries()) {
      for (const b of group.items.slice(i + 1)) expect(rectDistance(a, b)).toBeGreaterThanOrEqual(60);
    }
    const gaps = gapsBetween(group.items);
    if (entry.generator === "salon") {
      // Packing leaves some wider strips, but every piece sits exactly one gap from a neighbour.
      for (const item of group.items) {
        expect(gaps.some((gap) => (gap.aId === item.id || gap.bId === item.id) && gap.gapMm === 60)).toBe(true);
      }
    } else {
      expect(gaps.every((gap) => gap.gapMm === 60)).toBe(true);
    }
    if (pieces.length > 1) expect(gaps.length).toBeGreaterThanOrEqual(pieces.length - 1);

    // Deterministic.
    expect(generateLayout(id, defaultPieces(entry), { gapMm: 60 })).toEqual(group);
  });

  it("does not mutate the pieces it is given", () => {
    const pieces = defaultPieces(template("salon-7"));
    const before = structuredClone(pieces);
    generateLayout("salon-7", pieces, { gapMm: 60 });
    expect(pieces).toEqual(before);
  });
});

describe("the blueprint's worked trio", () => {
  it("three 460 × 634 pieces with 60 mm gaps are 1500 mm wide and need a 1900 mm wall", () => {
    const group = generateLayout("trio", trioPieces(), { gapMm: 60 });
    expect(group.widthMm).toBe(1500);
    expect(group.heightMm).toBe(634);
    expect(group.items.map((item) => [item.xMm, item.yMm])).toEqual([
      [0, 0],
      [520, 0],
      [1040, 0],
    ]);
    expect(minWallWidth(group)).toBe(1900);
  });

  it("re-flows when the spacing changes", () => {
    expect(generateLayout("trio", trioPieces(), { gapMm: 40 }).widthMm).toBe(1460);
    expect(generateLayout("trio", trioPieces(), { gapMm: 0 }).widthMm).toBe(1380);
  });
});

describe("row generator", () => {
  const mixed = [piece("a", 250, 337), piece("b", 460, 634), piece("c", 337, 460)];

  it("aligns mixed sizes on their centres", () => {
    const group = generateLayout("center-line", mixed, { gapMm: 60 });
    expect(group.items.map((item) => item.xMm)).toEqual([0, 310, 830]);
    // 634 − 337 is odd, so the smallest piece sits half a millimetre off the shared centre line.
    for (const item of group.items) expect(Math.abs(centerY(item) - 317)).toBeLessThanOrEqual(0.5);
    expect(group.widthMm).toBe(250 + 460 + 337 + 120);
    expect(group.heightMm).toBe(634);
  });

  it("aligns on tops or bottoms when the template says so", () => {
    const top: LayoutTemplate = { ...template("center-line"), generator: "row", params: { align: "top" } };
    const bottom: LayoutTemplate = { ...template("center-line"), generator: "row", params: { align: "bottom" } };
    expect(layoutWithTemplate(top, mixed, { gapMm: 60 }).items.map((item) => item.yMm)).toEqual([0, 0, 0]);
    expect(layoutWithTemplate(bottom, mixed, { gapMm: 60 }).items.map((item) => item.yMm + item.outer.h)).toEqual([634, 634, 634]);
  });

  it("keeps slot order from left to right", () => {
    const group = generateLayout("center-line", mixed, { gapMm: 60 });
    expect(at(group, 0).xMm).toBeLessThan(at(group, 1).xMm);
    expect(at(group, 1).xMm).toBeLessThan(at(group, 2).xMm);
  });
});

describe("grid generator", () => {
  it("fills row by row", () => {
    const group = generateLayout("grid-2x3", defaultPieces(template("grid-2x3")), { gapMm: 60 });
    expect(group.items.map((item) => [item.xMm, item.yMm])).toEqual([
      [0, 0],
      [310, 0],
      [620, 0],
      [0, 397],
      [310, 397],
      [620, 397],
    ]);
  });

  it("centres mixed sizes in cells of the largest width and height", () => {
    // Largest width 460, largest height 634: cells are 460 × 634, 60 mm apart.
    const pieces = [piece("a", 460, 337), piece("b", 250, 634), piece("c", 250, 337), piece("d", 460, 634)];
    const group = generateLayout("grid-2x2", pieces, { gapMm: 60 });
    expect([group.widthMm, group.heightMm]).toEqual([980, 1328]);
    const cellCenters = [
      [230, 317],
      [750, 317],
      [230, 1011],
      [750, 1011],
    ];
    for (const [index, [cx, cy]] of cellCenters.entries()) {
      expect(Math.abs(centerX(at(group, index)) - (cx ?? 0))).toBeLessThanOrEqual(0.5);
      expect(Math.abs(centerY(at(group, index)) - (cy ?? 0))).toBeLessThanOrEqual(0.5);
    }
  });

  it("shrinks the group to its pieces when an edge column holds only small ones", () => {
    // Column 0 holds 250-wide pieces centred in 460-wide cells: the bounding box still starts at 0.
    const pieces = [piece("a", 250, 337), piece("b", 460, 337), piece("c", 250, 337), piece("d", 460, 337)];
    const group = generateLayout("grid-2x2", pieces, { gapMm: 60 });
    expect(boundingBox(group.items)).toEqual({ xMm: 0, yMm: 0, widthMm: 875, heightMm: 734 });
  });

  it("continues into another row rather than dropping a piece beyond rows × cols", () => {
    const pieces = [1, 2, 3, 4, 5].map((n) => piece(`p${n}`, 337, 460));
    const group = generateLayout("grid-2x2", pieces, { gapMm: 60 });
    expect(group.items).toHaveLength(5);
    expect(at(group, 4)).toMatchObject({ xMm: 0, yMm: 1040 });
    expect(anyOverlap(group.items)).toBe(false);
  });
});

describe("column generator", () => {
  it("stacks mixed sizes on a shared centre axis", () => {
    const group = generateLayout("ladder", [piece("a", 460, 337), piece("b", 250, 337), piece("c", 634, 460)], { gapMm: 60 });
    expect(group.items.map((item) => item.yMm)).toEqual([0, 397, 794]);
    for (const item of group.items) expect(centerX(item)).toBe(317);
    expect([group.widthMm, group.heightMm]).toEqual([634, 1254]);
  });
});

describe("preset generator (The Eclectic)", () => {
  const eclectic = template("eclectic-5");

  it("places the default pieces on the authored slots", () => {
    const group = generateLayout("eclectic-5", defaultPieces(eclectic), { gapMm: 60 });
    expect(group.items.map((item) => [item.xMm, item.yMm])).toEqual([
      [520, 50],
      [0, 0],
      [1040, 397],
      [210, 397],
      [1040, 0],
    ]);
  });

  it("has fixed spacing: the gap option changes nothing", () => {
    const pieces = defaultPieces(eclectic);
    expect(generateLayout("eclectic-5", pieces, { gapMm: 120 })).toEqual(generateLayout("eclectic-5", pieces, { gapMm: 60 }));
    expect(eclectic.adjustableGap).toBe(false);
  });

  it("keeps each slot's centre for a smaller piece", () => {
    const pieces = defaultPieces(eclectic);
    pieces[0] = piece("p0", 337, 460); // an A3 in the A2 slot
    const group = generateLayout("eclectic-5", pieces, { gapMm: 60 });
    // The A2 slot's centre is (750, 367); nothing else moves.
    expect(Math.abs(centerX(at(group, 0)) - 750)).toBeLessThanOrEqual(0.5);
    expect(centerY(at(group, 0))).toBe(367);
    expect(at(group, 1)).toMatchObject({ xMm: 0, yMm: 0 });
    expect(at(group, 2)).toMatchObject({ xMm: 1040, yMm: 397 });
  });

  it("lets a piece larger than its slot overlap instead of pushing its neighbours", () => {
    const pieces = defaultPieces(eclectic);
    pieces[0] = piece("p0", 634, 881); // a mounted A2 in the A2 slot
    const group = generateLayout("eclectic-5", pieces, { gapMm: 60 });
    const reference = generateLayout("eclectic-5", defaultPieces(eclectic), { gapMm: 60 });

    // The neighbours keep their places relative to each other.
    const offset = (g: LayoutGroup, i: number, j: number) => [at(g, j).xMm - at(g, i).xMm, at(g, j).yMm - at(g, i).yMm];
    expect(offset(group, 1, 2)).toEqual(offset(reference, 1, 2));
    expect(offset(group, 3, 4)).toEqual(offset(reference, 3, 4));

    const wall: WallSpec = { ...BARE_WALL };
    const issues = validateDesign(anchorGroup(group, wall), wall);
    expect(issues.filter((entry) => entry.code === "OVERLAP").length).toBeGreaterThan(0);
    expect(issues.filter((entry) => entry.code === "OVERLAP").every((entry) => entry.itemIds.includes("p0"))).toBe(true);
  });

  it("lines extra pieces up under the block rather than losing them", () => {
    const pieces = [...defaultPieces(eclectic), piece("extra", 250, 337)];
    const group = generateLayout("eclectic-5", pieces, { gapMm: 60 });
    expect(group.items).toHaveLength(6);
    expect(at(group, 5)).toMatchObject({ id: "extra", xMm: 625, yMm: 794 });
    expect(anyOverlap(group.items)).toBe(false);
  });
});

describe("salon generator", () => {
  const salon = template("salon-7");

  it("gives the same layout for the same input, every time", () => {
    const first = generateLayout("salon-7", defaultPieces(salon), { gapMm: 60 });
    for (let run = 0; run < 5; run++) expect(generateLayout("salon-7", defaultPieces(salon), { gapMm: 60 })).toEqual(first);
  });

  it("pins the default salon so a change to the packing is noticed", () => {
    const group = generateLayout("salon-7", defaultPieces(salon), { gapMm: 60 });
    expect(group.items.map((item) => [item.xMm, item.yMm])).toEqual([
      [397, 310],
      [917, 459],
      [0, 397],
      [917, 62],
      [0, 87],
      [1227, 62],
      [520, 0],
    ]);
  });

  it("builds around the largest piece and stays near the 1.5 target aspect", () => {
    const group = generateLayout("salon-7", defaultPieces(salon), { gapMm: 60 });
    const largest = at(group, 0);
    // The A2 is placed first, so the others surround it: it touches neither side of the group.
    expect(largest.xMm).toBeGreaterThan(0);
    expect(largest.xMm + largest.outer.w).toBeLessThan(group.widthMm);
    expect(group.widthMm / group.heightMm).toBeGreaterThan(1.2);
    expect(group.widthMm / group.heightMm).toBeLessThan(1.8);
  });

  it("breaks area ties by slot order", () => {
    // Two equal pieces: whichever comes first in slot order takes the first-placed position.
    const forward = generateLayout("salon-7", [piece("x", 460, 634), piece("y", 460, 634), piece("z", 250, 337)], { gapMm: 60 });
    const swapped = generateLayout("salon-7", [piece("y", 460, 634), piece("x", 460, 634), piece("z", 250, 337)], { gapMm: 60 });
    expect(swapped.items.map((item) => [item.xMm, item.yMm])).toEqual(forward.items.map((item) => [item.xMm, item.yMm]));
  });

  it("follows the template's target aspect", () => {
    const pieces = Array.from({ length: 6 }, (_, index) => piece(`p${index}`, 300, 300));
    const wide: LayoutTemplate = { ...salon, generator: "salon", params: { targetAspect: 3 } };
    const tall: LayoutTemplate = { ...salon, generator: "salon", params: { targetAspect: 0.4 } };
    const wideGroup = layoutWithTemplate(wide, pieces, { gapMm: 60 });
    const tallGroup = layoutWithTemplate(tall, pieces, { gapMm: 60 });
    expect(wideGroup.widthMm / wideGroup.heightMm).toBeGreaterThan(tallGroup.widthMm / tallGroup.heightMm);
    expect(anyOverlap(wideGroup.items)).toBe(false);
    expect(anyOverlap(tallGroup.items)).toBe(false);
  });

  it("packs up to 20 pieces without overlaps", () => {
    const pieces = Array.from({ length: 20 }, (_, index) => piece(`p${index}`, 250 + (index % 3) * 100, 337 + (index % 4) * 60));
    const group = generateLayout("salon-7", pieces, { gapMm: 60 });
    expect(group.items).toHaveLength(20);
    expect(anyOverlap(group.items)).toBe(false);
  });
});

describe("generateLayout edge cases", () => {
  it("throws for an unknown template, and for free arrangement, which has no generator", () => {
    expect(() => generateLayout("nope", trioPieces(), { gapMm: 60 })).toThrow(RangeError);
    expect(() => generateLayout("free", trioPieces(), { gapMm: 60 })).toThrow(/Unknown layout template: free/);
  });

  it("returns an empty group for no pieces", () => {
    for (const entry of LAYOUT_TEMPLATES) {
      expect(generateLayout(entry.id, [], { gapMm: 60 })).toEqual({ widthMm: 0, heightMm: 0, items: [] });
    }
  });

  it("treats a negative gap as 0 and a missing one as the default", () => {
    expect(generateLayout("trio", trioPieces(), { gapMm: -40 }).widthMm).toBe(1380);
    expect(generateLayout("trio", trioPieces(), { gapMm: Number.NaN }).widthMm).toBe(1500);
    expect(generateLayout("trio", trioPieces(), { gapMm: 59.6 }).widthMm).toBe(1500);
  });

  it("lays out a single piece at the origin with any template", () => {
    for (const entry of LAYOUT_TEMPLATES) {
      const group = generateLayout(entry.id, [piece("only", 460, 634)], { gapMm: 60 });
      expect(group).toEqual({ widthMm: 460, heightMm: 634, items: [{ id: "only", xMm: 0, yMm: 0, outer: { w: 460, h: 634 }, slot: 0 }] });
    }
  });
});

describe("anchorGroup", () => {
  const trio = generateLayout("trio", trioPieces(), { gapMm: 60 });

  it("centres on the wall with the group's centre at eye level when there is no furniture", () => {
    // Wall 4000 × 2800, eye level 1450: centre line at y = 1350, so the 634 mm group starts at 1033.
    const items = anchorGroup(trio, BARE_WALL);
    expect(items.map((item) => [item.xMm, item.yMm])).toEqual([
      [1250, 1033],
      [1770, 1033],
      [2290, 1033],
    ]);
    expect(items.map((item) => [item.id, item.slot])).toEqual([
      ["a", 0],
      ["b", 1],
      ["c", 2],
    ]);
  });

  it("sits the group's bottom one clearance above the furniture", () => {
    // Sofa top at 2800 − 850 = 1950; minus 200 clearance = 1750; minus 634 = 1116.
    const items = anchorGroup(trio, SOFA_WALL);
    expect(items.map((item) => [item.xMm, item.yMm])).toEqual([
      [1250, 1116],
      [1770, 1116],
      [2290, 1116],
    ]);
  });

  it("follows furniture that was dragged sideways", () => {
    const wall: WallSpec = { ...SOFA_WALL, furniture: { type: "sofa", widthMm: 2200, heightMm: 850, centerXMm: 1200 } };
    expect(anchorOffset(trio, wall)).toEqual({ dxMm: 450, dyMm: 1116 });
  });

  it("keeps the group 50 mm inside the wall's edges when it can", () => {
    const pushedLeft: WallSpec = { ...SOFA_WALL, furniture: { type: "sofa", widthMm: 2200, heightMm: 850, centerXMm: 600 } };
    expect(anchorOffset(trio, pushedLeft).dxMm).toBe(50);
    const pushedRight: WallSpec = { ...SOFA_WALL, furniture: { type: "sofa", widthMm: 2200, heightMm: 850, centerXMm: 3900 } };
    expect(anchorOffset(trio, pushedRight).dxMm).toBe(4000 - 50 - 1500);
    // Eye level near the ceiling would push the group off the top.
    expect(anchorOffset(trio, { ...BARE_WALL, eyeLevelMm: 2700 }).dyMm).toBe(50);
    expect(anchorOffset(trio, { ...BARE_WALL, eyeLevelMm: 100 }).dyMm).toBe(2800 - 50 - 634);
  });

  it("centres a group that fits the wall but leaves no room for the margin", () => {
    const wall: WallSpec = { ...BARE_WALL, widthMm: 1550 };
    const items = anchorGroup(trio, wall);
    expect(items[0]?.xMm).toBe(25);
    expect(validateDesign(items, wall).filter((entry) => entry.severity === "error")).toEqual([]);
  });

  it("keeps a group that is larger than the wall centred, and validation reports it", () => {
    const wall: WallSpec = { ...BARE_WALL, widthMm: 1200 };
    const items = anchorGroup(trio, wall);
    expect(items[0]?.xMm).toBe(-150);
    expect(items[2] ? items[2].xMm + items[2].outer.w : 0).toBe(1350);
    expect(validateDesign(items, wall).map((entry) => entry.code)).toContain("GROUP_LARGER_THAN_WALL");
  });

  it("rounds to whole millimetres", () => {
    const odd: LayoutGroup = { widthMm: 461, heightMm: 635, items: [placed("a", 0, 0, 461, 635)] };
    const { dxMm, dyMm } = anchorOffset(odd, { ...BARE_WALL, widthMm: 4000 });
    expect(Number.isInteger(dxMm)).toBe(true);
    expect(Number.isInteger(dyMm)).toBe(true);
  });

  it("does not mutate the group", () => {
    const before = structuredClone(trio);
    anchorGroup(trio, SOFA_WALL);
    expect(trio).toEqual(before);
  });
});

describe("recenter", () => {
  const anchored = anchorGroup(generateLayout("trio", trioPieces(), { gapMm: 60 }), SOFA_WALL);

  it("moves a dragged arrangement back to its anchor, keeping the pieces' spacing", () => {
    const dragged = anchored.map((item) => ({ ...item, xMm: item.xMm - 730, yMm: item.yMm + 210 }));
    expect(recenter(dragged, SOFA_WALL)).toEqual(anchored);
  });

  it("can recentre one axis only", () => {
    const dragged = anchored.map((item) => ({ ...item, xMm: item.xMm - 730, yMm: item.yMm + 210 }));
    expect(recenter(dragged, SOFA_WALL, { axis: "x" }).map((item) => [item.xMm, item.yMm])).toEqual(
      anchored.map((item) => [item.xMm, item.yMm + 210]),
    );
    expect(recenter(dragged, SOFA_WALL, { axis: "y" }).map((item) => [item.xMm, item.yMm])).toEqual(
      anchored.map((item) => [item.xMm - 730, item.yMm]),
    );
  });

  it("returns the same array when nothing moves or the wall is empty", () => {
    expect(recenter(anchored, SOFA_WALL)).toBe(anchored);
    const empty: Placed[] = [];
    expect(recenter(empty, SOFA_WALL)).toBe(empty);
  });

  it("treats a free arrangement as one group", () => {
    const free = [placed("a", 0, 0, 200, 200), placed("b", 400, 300, 200, 200)];
    const moved = recenter(free, BARE_WALL);
    // 600 × 500 group on a 4000 × 2800 wall, centre at eye level: top-left at (1700, 1100).
    expect(moved.map((item) => [item.xMm, item.yMm])).toEqual([
      [1700, 1100],
      [2100, 1400],
    ]);
  });
});

describe("sizingGuidance", () => {
  it("says the 150 cm trio is about two-thirds of a 220 cm sofa", () => {
    expect(sizingGuidance({ widthMm: 1500 }, SOFA_WALL)).toEqual({
      reference: "furniture",
      referenceWidthMm: 2200,
      groupWidthMm: 1500,
      ratioBps: 6818,
      verdict: "good",
    });
  });

  it("accepts 55% to 80% of the furniture's width, inclusive", () => {
    expect(sizingGuidance({ widthMm: 1210 }, SOFA_WALL).verdict).toBe("good");
    expect(sizingGuidance({ widthMm: 1760 }, SOFA_WALL).verdict).toBe("good");
    expect(sizingGuidance({ widthMm: 1200 }, SOFA_WALL).verdict).toBe("too-small");
    expect(sizingGuidance({ widthMm: 1770 }, SOFA_WALL).verdict).toBe("too-large");
  });

  it("measures against the wall when there is no furniture", () => {
    expect(sizingGuidance({ widthMm: 1500 }, BARE_WALL)).toMatchObject({ reference: "wall", referenceWidthMm: 4000, ratioBps: 3750, verdict: "good" });
    // A 1500 mm group needs a 1900 mm wall.
    expect(sizingGuidance({ widthMm: 1500 }, { ...BARE_WALL, widthMm: 1900 }).verdict).toBe("good");
    expect(sizingGuidance({ widthMm: 1500 }, { ...BARE_WALL, widthMm: 1890 }).verdict).toBe("too-large");
    // A single small frame on a very wide wall.
    expect(sizingGuidance({ widthMm: 460 }, BARE_WALL).verdict).toBe("too-small");
  });
});

describe("suggestFit", () => {
  const sizesDown = (p: Piece): Piece | null => {
    if (p.outer.w === 460) return { id: p.id, outer: { w: 337, h: 460 } };
    if (p.outer.w === 337) return { id: p.id, outer: { w: 250, h: 337 } };
    return null;
  };

  it("changes nothing when the layout already fits", () => {
    const result = suggestFit(trioPieces(), "trio", SOFA_WALL, { gapMm: 60 });
    expect(result).toMatchObject({ fits: true, strategy: "as-is", gapMm: 60, resizedIds: [], removedIds: [] });
    expect(result.group.widthMm).toBe(1500);
    expect(result.items).toEqual(anchorGroup(result.group, SOFA_WALL));
    expect(result.guidance.verdict).toBe("good");
  });

  it("tightens the gap first, in 10 mm steps", () => {
    // 1500 at 60 mm, 1480 at 50, 1460 at 40, 1440 at 30: the first that fits a 1450 mm wall.
    const wall: WallSpec = { ...BARE_WALL, widthMm: 1450 };
    const result = suggestFit(trioPieces(), "trio", wall, { gapMm: 60 });
    expect(result).toMatchObject({ fits: true, strategy: "tighter-gap", gapMm: 30, resizedIds: [], removedIds: [] });
    expect(result.group.widthMm).toBe(1440);
    expect(validateDesign(result.items, wall).filter((entry) => entry.severity === "error")).toEqual([]);
  });

  it("never goes below the minimum gap", () => {
    const wall: WallSpec = { ...BARE_WALL, widthMm: 1425 };
    expect(suggestFit(trioPieces(), "trio", wall, { gapMm: 60 })).toMatchObject({ fits: true, gapMm: 20 });
    expect(suggestFit(trioPieces(), "trio", { ...wall, widthMm: 1419 }, { gapMm: 60 })).toMatchObject({ fits: false, strategy: "none" });
    expect(suggestFit(trioPieces(), "trio", { ...wall, widthMm: 1450 }, { gapMm: 60, minGapMm: 40 })).toMatchObject({ fits: false });
  });

  it("then tries every piece one size smaller, when the caller says what smaller is", () => {
    const wall: WallSpec = { ...BARE_WALL, widthMm: 1200 };
    const result = suggestFit(trioPieces(), "trio", wall, { gapMm: 60, smaller: sizesDown });
    expect(result).toMatchObject({ fits: true, strategy: "smaller-sizes", gapMm: 60, resizedIds: ["a", "b", "c"], removedIds: [] });
    expect(result.pieces.map((p) => p.outer)).toEqual([
      { w: 337, h: 460 },
      { w: 337, h: 460 },
      { w: 337, h: 460 },
    ]);
    expect(result.group.widthMm).toBe(1131);
  });

  it("steps sizes down more than once when it has to", () => {
    const wall: WallSpec = { ...BARE_WALL, widthMm: 1000 };
    const result = suggestFit(trioPieces(), "trio", wall, { gapMm: 60, smaller: sizesDown });
    expect(result).toMatchObject({ fits: true, strategy: "smaller-sizes", gapMm: 60 });
    expect(result.group.widthMm).toBe(870);
  });

  it("then drops pieces from the end, down to the template's minimum", () => {
    // Five 460 mm pieces: 2380 at the tightest gap, four are 1900, three are 1500 at the full gap.
    const pieces = [0, 1, 2, 3, 4].map((n) => piece(`p${n}`, 460, 634));
    const wall: WallSpec = { ...BARE_WALL, widthMm: 1700 };
    const result = suggestFit(pieces, "center-line", wall, { gapMm: 60 });
    expect(result).toMatchObject({ fits: true, strategy: "fewer-pieces", gapMm: 60, removedIds: ["p3", "p4"], resizedIds: [] });
    expect(result.pieces.map((p) => p.id)).toEqual(["p0", "p1", "p2"]);
  });

  it("prefers a tighter gap to dropping one more piece", () => {
    // Four pieces fit at 1840 + 3 × 20 = 1900.
    const pieces = [0, 1, 2, 3, 4].map((n) => piece(`p${n}`, 460, 634));
    const result = suggestFit(pieces, "center-line", { ...BARE_WALL, widthMm: 1900 }, { gapMm: 60 });
    expect(result).toMatchObject({ fits: true, strategy: "fewer-pieces", gapMm: 20, removedIds: ["p4"] });
  });

  it("gives the original arrangement back when nothing fits", () => {
    // A trio cannot lose a piece, and no smaller sizes were offered.
    const wall: WallSpec = { ...BARE_WALL, widthMm: 1000 };
    const result = suggestFit(trioPieces(), "trio", wall, { gapMm: 60 });
    expect(result).toMatchObject({ fits: false, strategy: "none", gapMm: 60, resizedIds: [], removedIds: [] });
    expect(result.pieces).toEqual(trioPieces());
    expect(result.group.widthMm).toBe(1500);
    expect(validateDesign(result.items, wall).map((entry) => entry.code)).toContain("GROUP_LARGER_THAN_WALL");
  });

  it("leaves a preset's fixed spacing alone", () => {
    const pieces = defaultPieces(template("eclectic-5"));
    const result = suggestFit(pieces, "eclectic-5", { ...BARE_WALL, widthMm: 1450 }, { gapMm: 30 });
    expect(result).toMatchObject({ fits: false, strategy: "none", gapMm: 60 });
    expect(suggestFit(pieces, "eclectic-5", BARE_WALL, { gapMm: 30 })).toMatchObject({ fits: true, strategy: "as-is", gapMm: 60 });
  });

  it("checks the height as well as the width", () => {
    // Three stacked 634 mm pieces are 2022 mm high at the full gap and 1942 at the tightest.
    const pieces = [piece("a", 460, 634), piece("b", 460, 634), piece("c", 460, 634)];
    const wall: WallSpec = { ...BARE_WALL, heightMm: 2000 };
    expect(suggestFit(pieces, "ladder", wall, { gapMm: 60 })).toMatchObject({ fits: true, strategy: "tighter-gap", gapMm: 40 });
  });

  it("survives a `smaller` callback that never bottoms out", () => {
    const shrinkForever = (p: Piece): Piece => ({ id: p.id, outer: { w: p.outer.w - 1, h: p.outer.h } });
    const result = suggestFit(trioPieces(), "trio", { ...BARE_WALL, widthMm: 1000 }, { gapMm: 60, smaller: shrinkForever });
    expect(result.fits).toBe(false);
  });

  it("handles an empty wall and unknown templates", () => {
    expect(suggestFit([], "trio", BARE_WALL, { gapMm: 60 })).toMatchObject({ fits: true, strategy: "as-is", pieces: [], items: [] });
    expect(() => suggestFit(trioPieces(), "nope", BARE_WALL, { gapMm: 60 })).toThrow(RangeError);
  });
});
