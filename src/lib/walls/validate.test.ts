import { describe, expect, it } from "vitest";

import { anchorGroup, generateLayout } from "./layout";
import { BARE_WALL, placed, SOFA_WALL, trioPieces } from "./test-fixtures";
import type { IssueCode, Placed, WallSpec } from "./types";
import { blocksCart, canAddPiece, FURNITURE_NOUNS, ISSUE_KIND, ISSUE_MESSAGES, ISSUE_SEVERITY, validateDesign } from "./validate";

const ALL_CODES: IssueCode[] = [
  "OVERLAP",
  "OUT_OF_WALL",
  "GROUP_LARGER_THAN_WALL",
  "UNAVAILABLE",
  "TIGHT_GAP",
  "BEHIND_FURNITURE",
  "HEIGHT_HINT",
  "MAX_PIECES",
];

function codes(items: Placed[], wall: WallSpec, opts?: Parameters<typeof validateDesign>[2]): IssueCode[] {
  return validateDesign(items, wall, opts).map((entry) => entry.code);
}

/** A piece whose centre is at eye level on the bare wall (y = 1350), so HEIGHT_HINT stays quiet. */
function atEyeLevel(id: string, xMm: number, w = 400, h = 400): Placed {
  return placed(id, xMm, 1350 - h / 2, w, h);
}

/** `count` 100 mm squares in rows of ten, 150 mm apart, centred near eye level. */
function manyPieces(count: number): Placed[] {
  return Array.from({ length: count }, (_, index) => placed(`p${index}`, 500 + (index % 10) * 250, 1050 + Math.floor(index / 10) * 250, 100, 100));
}

describe("validateDesign", () => {
  it("passes the anchored trio, with and without furniture", () => {
    const trio = generateLayout("trio", trioPieces(), { gapMm: 60 });
    expect(validateDesign(anchorGroup(trio, BARE_WALL), BARE_WALL)).toEqual([]);
    expect(validateDesign(anchorGroup(trio, SOFA_WALL), SOFA_WALL)).toEqual([]);
  });

  it("has nothing to report on an empty wall", () => {
    expect(validateDesign([], BARE_WALL)).toEqual([]);
    expect(validateDesign([], SOFA_WALL, { unavailableIds: ["gone"] })).toEqual([]);
  });

  describe("OVERLAP", () => {
    it("reports each overlapping pair as an error", () => {
      const items = [atEyeLevel("a", 1000), atEyeLevel("b", 1300), atEyeLevel("c", 2500)];
      expect(validateDesign(items, BARE_WALL)).toEqual([{ code: "OVERLAP", severity: "error", itemIds: ["a", "b"] }]);
    });

    it("reports every pair when three pieces pile up", () => {
      const items = [atEyeLevel("a", 1000), atEyeLevel("b", 1100), atEyeLevel("c", 1200)];
      expect(validateDesign(items, BARE_WALL).map((entry) => entry.itemIds)).toEqual([
        ["a", "b"],
        ["a", "c"],
        ["b", "c"],
      ]);
    });

    it("does not fire for pieces that only touch", () => {
      const items = [atEyeLevel("a", 1000), atEyeLevel("b", 1400)];
      expect(codes(items, BARE_WALL)).not.toContain("OVERLAP");
    });
  });

  describe("OUT_OF_WALL", () => {
    it.each([
      ["left", placed("a", -1, 1150, 400, 400)],
      ["top", placed("a", 1000, -1, 400, 400)],
      ["right", placed("a", 3601, 1150, 400, 400)],
      ["floor", placed("a", 1000, 2401, 400, 400)],
    ])("reports a piece past the %s edge as an error", (_edge, item) => {
      const issues = validateDesign([item], BARE_WALL).filter((entry) => entry.code === "OUT_OF_WALL");
      expect(issues).toEqual([{ code: "OUT_OF_WALL", severity: "error", itemIds: ["a"] }]);
    });

    it("accepts pieces flush with the wall's edges", () => {
      const items = [placed("a", 0, 0, 400, 400), placed("b", 3600, 2400, 400, 400)];
      expect(codes(items, BARE_WALL)).not.toContain("OUT_OF_WALL");
    });
  });

  describe("GROUP_LARGER_THAN_WALL", () => {
    const narrow: WallSpec = { ...BARE_WALL, widthMm: 1200 };
    const trio = generateLayout("trio", trioPieces(), { gapMm: 60 });

    it("reports an arrangement wider than the wall as one error about the whole group", () => {
      const issues = validateDesign(anchorGroup(trio, narrow), narrow);
      expect(issues).toEqual([{ code: "GROUP_LARGER_THAN_WALL", severity: "error", itemIds: [] }]);
    });

    it("reports an arrangement taller than the wall", () => {
      const items = [placed("a", 1000, -100, 400, 1500), placed("b", 1000, 1500, 400, 1500)];
      expect(codes(items, BARE_WALL)).toContain("GROUP_LARGER_THAN_WALL");
    });

    it("replaces OUT_OF_WALL, which no move could fix", () => {
      expect(codes(anchorGroup(trio, narrow), narrow)).not.toContain("OUT_OF_WALL");
    });

    it("does not fire for a group that fits but was dragged outside", () => {
      const items = anchorGroup(trio, BARE_WALL).map((item) => ({ ...item, xMm: item.xMm - 2000 }));
      const found = codes(items, BARE_WALL);
      expect(found).not.toContain("GROUP_LARGER_THAN_WALL");
      expect(found.filter((code) => code === "OUT_OF_WALL")).toHaveLength(2);
    });

    it("does not fire for a group exactly as wide as the wall", () => {
      const exact: WallSpec = { ...BARE_WALL, widthMm: 1500 };
      expect(codes(anchorGroup(trio, exact), exact)).toEqual([]);
    });
  });

  describe("UNAVAILABLE", () => {
    const items = [atEyeLevel("a", 1000), atEyeLevel("b", 1600)];

    it("reports each unavailable piece as an error", () => {
      expect(validateDesign(items, BARE_WALL, { unavailableIds: ["b"] })).toEqual([{ code: "UNAVAILABLE", severity: "error", itemIds: ["b"] }]);
      expect(validateDesign(items, BARE_WALL, { unavailableIds: ["b", "a"] }).map((entry) => entry.itemIds)).toEqual([["a"], ["b"]]);
    });

    it("ignores ids that are not on the wall, and says nothing when all pieces are available", () => {
      expect(validateDesign(items, BARE_WALL, { unavailableIds: ["zzz"] })).toEqual([]);
      expect(validateDesign(items, BARE_WALL, { unavailableIds: [] })).toEqual([]);
    });
  });

  describe("TIGHT_GAP", () => {
    it("warns when neighbours are under 20 mm apart", () => {
      const items = [atEyeLevel("a", 1000), atEyeLevel("b", 1419)];
      expect(validateDesign(items, BARE_WALL)).toEqual([{ code: "TIGHT_GAP", severity: "warning", itemIds: ["a", "b"] }]);
    });

    it("accepts a gap of exactly 20 mm", () => {
      expect(validateDesign([atEyeLevel("a", 1000), atEyeLevel("b", 1420)], BARE_WALL)).toEqual([]);
    });

    it("warns about touching frames instead of calling them an overlap", () => {
      expect(codes([atEyeLevel("a", 1000), atEyeLevel("b", 1400)], BARE_WALL)).toEqual(["TIGHT_GAP"]);
    });

    it("measures stacked and diagonal neighbours too", () => {
      const stacked = [placed("a", 1000, 940, 400, 400), placed("b", 1000, 1350, 400, 400)];
      expect(codes(stacked, BARE_WALL)).toEqual(["TIGHT_GAP"]);
      // Corner to corner: 10 mm across and 10 down is 14 mm apart; 15 and 15 is 21 mm.
      const close = [placed("a", 1000, 940, 400, 400), placed("b", 1410, 1350, 400, 400)];
      const clear = [placed("a", 1000, 935, 400, 400), placed("b", 1415, 1350, 400, 400)];
      expect(codes(close, BARE_WALL)).toEqual(["TIGHT_GAP"]);
      expect(codes(clear, BARE_WALL)).toEqual([]);
    });

    it("takes another threshold", () => {
      const items = [atEyeLevel("a", 1000), atEyeLevel("b", 1440)];
      expect(codes(items, BARE_WALL, { minGapMm: 50 })).toEqual(["TIGHT_GAP"]);
      expect(codes(items, BARE_WALL, { minGapMm: 40 })).toEqual([]);
    });
  });

  describe("BEHIND_FURNITURE", () => {
    // Sofa: 2200 wide, centred at 2000 (900 to 3100), top at y = 1950.

    it("warns when a piece's bottom is below the furniture's top, within its span", () => {
      const items = [placed("a", 1000, 1600, 400, 400)];
      expect(validateDesign(items, SOFA_WALL)).toEqual([{ code: "BEHIND_FURNITURE", severity: "warning", itemIds: ["a"] }]);
    });

    it("accepts a piece whose bottom rests exactly on the furniture's top line", () => {
      expect(validateDesign([placed("a", 1000, 1550, 400, 400)], SOFA_WALL)).toEqual([]);
    });

    it("accepts a low piece beside the furniture", () => {
      expect(validateDesign([placed("a", 500, 1800, 400, 400)], SOFA_WALL)).toEqual([]);
      expect(validateDesign([placed("a", 3100, 1800, 400, 400)], SOFA_WALL)).toEqual([]);
    });

    it("warns when a low piece only partly crosses the furniture's span", () => {
      expect(codes([placed("a", 501, 1800, 400, 400)], SOFA_WALL)).toEqual(["BEHIND_FURNITURE"]);
    });

    it("follows furniture that was moved sideways", () => {
      const wall: WallSpec = { ...SOFA_WALL, furniture: { type: "sofa", widthMm: 2200, heightMm: 850, centerXMm: 2600 } };
      expect(validateDesign([placed("a", 1000, 1800, 400, 400)], wall)).toEqual([]);
    });

    it("never fires without furniture", () => {
      expect(codes([placed("a", 1000, 2300, 400, 400)], BARE_WALL)).not.toContain("BEHIND_FURNITURE");
    });
  });

  describe("HEIGHT_HINT", () => {
    // Eye level 1450 on a 2800 wall is y = 1350.

    it("hints when the group's centre is more than 400 mm from eye level", () => {
      const low = [placed("a", 1000, 1551, 400, 400)];
      const high = [placed("a", 1000, 749, 400, 400)];
      expect(validateDesign(low, BARE_WALL)).toEqual([{ code: "HEIGHT_HINT", severity: "warning", itemIds: [] }]);
      expect(codes(high, BARE_WALL)).toEqual(["HEIGHT_HINT"]);
    });

    it("stays quiet at exactly 400 mm", () => {
      expect(validateDesign([placed("a", 1000, 1550, 400, 400)], BARE_WALL)).toEqual([]);
      expect(validateDesign([placed("a", 1000, 750, 400, 400)], BARE_WALL)).toEqual([]);
    });

    it("measures the whole group's centre, not each piece's", () => {
      const items = [placed("a", 1000, 550, 400, 400), placed("b", 1600, 1750, 400, 400)];
      expect(codes(items, BARE_WALL)).toEqual([]);
    });

    it("uses the wall's own eye level", () => {
      const wall: WallSpec = { ...BARE_WALL, eyeLevelMm: 1000 };
      expect(codes([placed("a", 1000, 1150, 400, 400)], wall)).toEqual(["HEIGHT_HINT"]);
    });

    it("never fires with furniture, where clearance sets the height", () => {
      expect(codes([placed("a", 1000, 100, 400, 400)], SOFA_WALL)).toEqual([]);
    });
  });

  describe("MAX_PIECES", () => {
    it("accepts 20 pieces", () => {
      expect(validateDesign(manyPieces(20), BARE_WALL)).toEqual([]);
    });

    it("reports the pieces past the 20th as an error", () => {
      expect(validateDesign(manyPieces(22), BARE_WALL)).toEqual([{ code: "MAX_PIECES", severity: "error", itemIds: ["p20", "p21"] }]);
    });

    it("canAddPiece stops the 21st before it happens", () => {
      expect(canAddPiece(0)).toBe(true);
      expect(canAddPiece(19)).toBe(true);
      expect(canAddPiece(20)).toBe(false);
    });
  });

  it("returns blocking issues first, each code in piece order", () => {
    const items = [
      placed("low", 1000, 1700, 400, 400), // behind the sofa
      placed("a", 1500, 900, 400, 400),
      placed("b", 1910, 900, 400, 400), // 10 mm from a
      placed("c", 2200, 900, 400, 400), // overlaps b
      placed("out", 3800, 900, 400, 400),
    ];
    const issues = validateDesign(items, SOFA_WALL, { unavailableIds: ["a"] });
    expect(issues.map((entry) => entry.code)).toEqual(["OVERLAP", "OUT_OF_WALL", "UNAVAILABLE", "TIGHT_GAP", "BEHIND_FURNITURE"]);
    expect(blocksCart(issues)).toBe(true);
  });

  it("does not mutate its input", () => {
    const items = [atEyeLevel("a", 1000), atEyeLevel("b", 1300)];
    const before = structuredClone(items);
    validateDesign(items, BARE_WALL, { unavailableIds: ["a"] });
    expect(items).toEqual(before);
  });
});

describe("severities (04 §8)", () => {
  it("blocks the cart for exactly the rules the blueprint marks as errors, plus a wall over the limit", () => {
    expect(ISSUE_SEVERITY).toEqual({
      OVERLAP: "error",
      OUT_OF_WALL: "error",
      GROUP_LARGER_THAN_WALL: "error",
      UNAVAILABLE: "error",
      TIGHT_GAP: "warning",
      BEHIND_FURNITURE: "warning",
      HEIGHT_HINT: "warning",
      MAX_PIECES: "error",
    });
  });

  it("keeps the blueprint's own labels for the interface", () => {
    expect(ISSUE_KIND.HEIGHT_HINT).toBe("hint");
    expect(ISSUE_KIND.MAX_PIECES).toBe("prevented");
    expect(ISSUE_KIND.TIGHT_GAP).toBe("warning");
    expect(ISSUE_KIND.OVERLAP).toBe("error");
  });

  it("blocksCart is true only when an error is present", () => {
    expect(blocksCart([])).toBe(false);
    expect(blocksCart([{ code: "TIGHT_GAP", severity: "warning", itemIds: ["a", "b"] }])).toBe(false);
    expect(blocksCart([{ code: "HEIGHT_HINT", severity: "warning", itemIds: [] }])).toBe(false);
    expect(
      blocksCart([
        { code: "TIGHT_GAP", severity: "warning", itemIds: ["a", "b"] },
        { code: "UNAVAILABLE", severity: "error", itemIds: ["a"] },
      ]),
    ).toBe(true);
  });
});

describe("messages", () => {
  it("has an English and an Arabic message for every code", () => {
    expect(Object.keys(ISSUE_MESSAGES).sort()).toEqual([...ALL_CODES].sort());
    for (const code of ALL_CODES) {
      expect(ISSUE_MESSAGES[code].en.length).toBeGreaterThan(0);
      expect(ISSUE_MESSAGES[code].ar).toMatch(/[؀-ۿ]/);
    }
  });

  it("carries the blueprint's wording", () => {
    expect(ISSUE_MESSAGES.OVERLAP.en).toBe("Two frames overlap. Move one to continue.");
    expect(ISSUE_MESSAGES.OVERLAP.ar).toBe("إطاران متداخلان. حرّك أحدهما للمتابعة.");
    expect(ISSUE_MESSAGES.MAX_PIECES.en).toBe("A wall can hold up to 20 pieces.");
    expect(ISSUE_MESSAGES.GROUP_LARGER_THAN_WALL.en).toBe("This layout is larger than your wall. Try smaller sizes.");
  });

  it("uses Western digits in Arabic (D07)", () => {
    for (const code of ALL_CODES) expect(ISSUE_MESSAGES[code].ar).not.toMatch(/[٠-٩۰-۹]/);
  });

  it("leaves a {furniture} placeholder that every furniture type can fill in both languages", () => {
    expect(ISSUE_MESSAGES.BEHIND_FURNITURE.en).toContain("{furniture}");
    expect(ISSUE_MESSAGES.BEHIND_FURNITURE.ar).toContain("{furniture}");
    expect(FURNITURE_NOUNS).toEqual({
      sofa: { en: "sofa", ar: "الكنبة" },
      bed: { en: "bed", ar: "السرير" },
      desk: { en: "desk", ar: "المكتب" },
      sideboard: { en: "sideboard", ar: "البوفيه" },
      console: { en: "console", ar: "الكونسول" },
    });
  });
});
