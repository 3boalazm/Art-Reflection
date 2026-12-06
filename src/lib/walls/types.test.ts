import { describe, expect, it } from "vitest";

import { WALL_LIMITS, WallDesignSchema, type WallDesign, type WallItem, type WallSpec } from "./types";

function item(index: number, overrides: Partial<WallItem> = {}): WallItem {
  return {
    id: `item-${index}`,
    artworkSlug: "morning-light",
    config: { size: "A3", frame: "OAK", mount: "WHITE" },
    xMm: 1250 + index * 520,
    yMm: 1116,
    slot: index,
    ...overrides,
  };
}

function design(overrides: Partial<WallDesign> = {}): WallDesign {
  return {
    schemaVersion: 1,
    title: "Living room wall",
    wall: {
      widthMm: 4000,
      heightMm: 2800,
      colorHex: "#F5F5F2",
      eyeLevelMm: 1450,
      clearanceMm: 200,
      furniture: { type: "sofa", widthMm: 2200, heightMm: 850, centerXMm: 2000 },
    },
    layout: { template: "trio", gapMm: 60, mode: "template" },
    items: [item(0), item(1), item(2)],
    ...overrides,
  };
}

function accepts(value: unknown): boolean {
  return WallDesignSchema.safeParse(value).success;
}

describe("WALL_LIMITS", () => {
  it("carries the blueprint's numbers", () => {
    expect(WALL_LIMITS).toMatchObject({
      minWidthMm: 1000,
      maxWidthMm: 8000,
      minHeightMm: 2000,
      maxHeightMm: 4000,
      maxPieces: 20,
      snapMm: 10,
      defaultGapMm: 60,
      defaultEyeLevelMm: 1450,
      defaultClearanceMm: 200,
    });
    expect(WALL_LIMITS).toMatchObject({
      sizeStepMm: 10,
      nudgeLargeMm: 50,
      nudgeFineMm: 1,
      edgeMarginMm: 50,
      sideClearanceMm: 200,
      tightGapMm: 20,
      heightHintMm: 400,
      equalGapToleranceMm: 2,
      furnitureFitMinBps: 5500,
      furnitureFitMaxBps: 8000,
    });
  });
});

describe("WallDesignSchema", () => {
  it("accepts a valid design and returns it unchanged", () => {
    const input = design();
    expect(WallDesignSchema.parse(input)).toEqual(input);
  });

  it("gives a wall that the engine takes as a WallSpec", () => {
    const wall: WallSpec = WallDesignSchema.parse(design()).wall;
    expect(wall.furniture?.type).toBe("sofa");
  });

  it("accepts a design without the optional fields", () => {
    const bare: WallDesign = {
      schemaVersion: 1,
      wall: { widthMm: 4000, heightMm: 2800, colorHex: "#F5F5F2", eyeLevelMm: 1450, clearanceMm: 200 },
      layout: { template: "solo", gapMm: 60, mode: "template" },
      items: [{ id: "only", artworkSlug: "morning-light", config: { size: "A2", frame: "BLACK", mount: null }, xMm: 1770, yMm: 1033 }],
    };
    expect(WallDesignSchema.parse(bare)).toEqual(bare);
  });

  it("accepts an empty wall, a free arrangement and unframed pieces", () => {
    expect(accepts(design({ items: [] }))).toBe(true);
    expect(accepts(design({ layout: { template: "free", gapMm: 60, mode: "free" } }))).toBe(true);
    expect(accepts(design({ items: [item(0, { config: { size: "A2", frame: null, mount: null } })] }))).toBe(true);
  });

  it("accepts a negative position: a group larger than its wall is centred", () => {
    expect(accepts(design({ items: [item(0, { xMm: -150 })] }))).toBe(true);
  });

  it("accepts exactly 20 items and rejects 21", () => {
    const items = (count: number) => Array.from({ length: count }, (_, index) => item(index));
    expect(accepts(design({ items: items(20) }))).toBe(true);
    expect(accepts(design({ items: items(21) }))).toBe(false);
  });

  it("rejects negative and zero sizes", () => {
    expect(accepts({ ...design(), wall: { ...design().wall, widthMm: -4000 } })).toBe(false);
    expect(accepts({ ...design(), wall: { ...design().wall, heightMm: 0 } })).toBe(false);
    expect(accepts({ ...design(), wall: { ...design().wall, eyeLevelMm: -1 } })).toBe(false);
    expect(accepts({ ...design(), wall: { ...design().wall, clearanceMm: -200 } })).toBe(false);
    expect(accepts({ ...design(), wall: { ...design().wall, furniture: { type: "sofa", widthMm: -2200, heightMm: 850, centerXMm: 2000 } } })).toBe(false);
    expect(accepts({ ...design(), wall: { ...design().wall, furniture: { type: "sofa", widthMm: 2200, heightMm: 0, centerXMm: 2000 } } })).toBe(false);
    expect(accepts({ ...design(), layout: { template: "trio", gapMm: -60, mode: "template" } })).toBe(false);
  });

  it("rejects walls outside the custom-size limits", () => {
    const withWall = (widthMm: number, heightMm: number) => ({ ...design(), wall: { ...design().wall, widthMm, heightMm } });
    expect(accepts(withWall(1000, 2000))).toBe(true);
    expect(accepts(withWall(8000, 4000))).toBe(true);
    expect(accepts(withWall(999, 2800))).toBe(false);
    expect(accepts(withWall(8001, 2800))).toBe(false);
    expect(accepts(withWall(4000, 1999))).toBe(false);
    expect(accepts(withWall(4000, 4001))).toBe(false);
  });

  it("rejects unknown fields at every level", () => {
    expect(accepts({ ...design(), extra: true })).toBe(false);
    expect(accepts({ ...design(), wall: { ...design().wall, texture: "brick" } })).toBe(false);
    expect(accepts({ ...design(), wall: { ...design().wall, furniture: { type: "sofa", widthMm: 2200, heightMm: 850, centerXMm: 2000, color: "red" } } })).toBe(
      false,
    );
    expect(accepts({ ...design(), layout: { template: "trio", gapMm: 60, mode: "template", locked: true } })).toBe(false);
    expect(accepts({ ...design(), items: [{ ...item(0), priceMinor: 190000 }] })).toBe(false);
    expect(accepts({ ...design(), items: [{ ...item(0), config: { size: "A3", frame: "OAK", mount: "WHITE", glass: "MATT" } }] })).toBe(false);
  });

  it("rejects the P2.1 wall photo, which is not part of this version", () => {
    expect(accepts({ ...design(), wall: { ...design().wall, photo: { fileId: 7, calibration: {} } } })).toBe(false);
  });

  it("names the artwork by slug and rejects an internal numeric id", () => {
    const withoutSlug: Record<string, unknown> = { ...item(0), artworkId: 142 };
    delete withoutSlug.artworkSlug;
    expect(accepts({ ...design(), items: [withoutSlug] })).toBe(false);
    expect(accepts({ ...design(), items: [{ ...item(0), artworkId: 142 }] })).toBe(false);
  });

  it("holds the slug to lowercase letters, digits and hyphens, up to 80 characters", () => {
    const withSlug = (artworkSlug: unknown) => ({ ...design(), items: [{ ...item(0), artworkSlug }] });
    expect(accepts(withSlug("cairo-rooftops-2"))).toBe(true);
    expect(accepts(withSlug("a".repeat(80)))).toBe(true);
    expect(accepts(withSlug("a".repeat(81)))).toBe(false);
    expect(accepts(withSlug(""))).toBe(false);
    expect(accepts(withSlug("Morning-Light"))).toBe(false);
    expect(accepts(withSlug("morning light"))).toBe(false);
    expect(accepts(withSlug("morning_light"))).toBe(false);
    expect(accepts(withSlug("ضوء-الصباح"))).toBe(false);
    expect(accepts(withSlug(142))).toBe(false);
  });

  it("takes any bounded code for size, frame and mount: reference data decides which exist", () => {
    const withConfig = (config: unknown) => ({ ...design(), items: [{ ...item(0), config }] });
    expect(accepts(withConfig({ size: "A1", frame: "BRASS", mount: "LINEN" }))).toBe(true);
    expect(accepts(withConfig({ size: "A3", frame: null, mount: null }))).toBe(true);
    expect(accepts(withConfig({ size: "", frame: null, mount: null }))).toBe(false);
    expect(accepts(withConfig({ size: "A".repeat(33), frame: null, mount: null }))).toBe(false);
    expect(accepts(withConfig({ size: "A3", frame: "", mount: null }))).toBe(false);
    expect(accepts(withConfig({ size: "A3", frame: "OAK" }))).toBe(false);
    expect(accepts(withConfig({ size: null, frame: null, mount: null }))).toBe(false);
  });

  it("rejects fractional millimetres", () => {
    expect(accepts({ ...design(), items: [{ ...item(0), xMm: 1250.5 }] })).toBe(false);
    expect(accepts({ ...design(), wall: { ...design().wall, widthMm: 4000.5 } })).toBe(false);
    expect(accepts({ ...design(), layout: { template: "trio", gapMm: 60.5, mode: "template" } })).toBe(false);
  });

  it("rejects another schema version, a bad colour, a bad mode and unknown furniture", () => {
    expect(accepts({ ...design(), schemaVersion: 2 })).toBe(false);
    expect(accepts({ ...design(), wall: { ...design().wall, colorHex: "white" } })).toBe(false);
    expect(accepts({ ...design(), wall: { ...design().wall, colorHex: "#FFF" } })).toBe(false);
    expect(accepts({ ...design(), layout: { template: "trio", gapMm: 60, mode: "auto" } })).toBe(false);
    expect(accepts({ ...design(), layout: { template: "", gapMm: 60, mode: "template" } })).toBe(false);
    expect(accepts({ ...design(), wall: { ...design().wall, furniture: { type: "piano", widthMm: 1500, heightMm: 1000, centerXMm: 2000 } } })).toBe(false);
  });

  it("rejects two items with the same id", () => {
    expect(accepts(design({ items: [item(0), item(1, { id: "item-0" })] }))).toBe(false);
  });

  it("rejects missing required fields and things that are not designs", () => {
    const withoutLayout: Record<string, unknown> = { ...design() };
    delete withoutLayout.layout;
    expect(accepts(withoutLayout)).toBe(false);
    expect(accepts(null)).toBe(false);
    expect(accepts("{}")).toBe(false);
    expect(accepts([])).toBe(false);
  });
});
