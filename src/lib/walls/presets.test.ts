import { describe, expect, it } from "vitest";

import { gapsBetween, rectsOverlap } from "./geometry";
import { clampWallSize, createWall, DEFAULT_WALL_COLOR_HEX, getRoomPreset, ROOM_PRESETS, WALL_COLORS, wallFromPreset } from "./presets";
import { FREE_TEMPLATE_ID, getTemplate, LAYOUT_TEMPLATES, templateAcceptsCount } from "./templates";
import { WALL_LIMITS, WallDesignSchema } from "./types";

const ARABIC = /[؀-ۿ]/;

describe("ROOM_PRESETS", () => {
  it("lists the blueprint's five rooms with their walls and furniture", () => {
    expect(ROOM_PRESETS.map((preset) => [preset.id, preset.wall.widthMm, preset.wall.heightMm, preset.furniture ?? null])).toEqual([
      ["living-room", 4000, 2800, { type: "sofa", widthMm: 2200, heightMm: 850 }],
      ["bedroom", 3600, 2700, { type: "bed", widthMm: 1800, heightMm: 1100 }],
      ["home-office", 3000, 2700, { type: "desk", widthMm: 1400, heightMm: 750 }],
      ["dining-room", 3600, 2700, { type: "sideboard", widthMm: 1800, heightMm: 800 }],
      ["hallway", 2500, 2700, null],
    ]);
  });

  it("offers the hallway a console without starting with it", () => {
    expect(getRoomPreset("hallway")?.optionalFurniture).toEqual({ type: "console", widthMm: 1000, heightMm: 800 });
  });

  it("names every room in both languages and keeps every wall within the limits", () => {
    for (const preset of ROOM_PRESETS) {
      expect(preset.name.en.length).toBeGreaterThan(0);
      expect(preset.name.ar).toMatch(ARABIC);
      expect(preset.wall.widthMm).toBeGreaterThanOrEqual(WALL_LIMITS.minWidthMm);
      expect(preset.wall.widthMm).toBeLessThanOrEqual(WALL_LIMITS.maxWidthMm);
      expect(preset.wall.heightMm).toBeGreaterThanOrEqual(WALL_LIMITS.minHeightMm);
      expect(preset.wall.heightMm).toBeLessThanOrEqual(WALL_LIMITS.maxHeightMm);
    }
    expect(new Set(ROOM_PRESETS.map((preset) => preset.id)).size).toBe(ROOM_PRESETS.length);
  });
});

describe("wallFromPreset", () => {
  it("builds the living room with the sofa centred and the blueprint's defaults", () => {
    expect(wallFromPreset("living-room")).toEqual({
      widthMm: 4000,
      heightMm: 2800,
      colorHex: "#F5F5F2",
      eyeLevelMm: 1450,
      clearanceMm: 200,
      furniture: { type: "sofa", widthMm: 2200, heightMm: 850, centerXMm: 2000 },
    });
  });

  it("leaves the hallway bare unless the console is asked for", () => {
    expect(wallFromPreset("hallway")).not.toHaveProperty("furniture");
    expect(wallFromPreset("hallway", { withOptionalFurniture: true })?.furniture).toEqual({
      type: "console",
      widthMm: 1000,
      heightMm: 800,
      centerXMm: 1250,
    });
  });

  it("takes a wall colour and returns null for an unknown room", () => {
    expect(wallFromPreset("bedroom", { colorHex: "#3B3B39" })?.colorHex).toBe("#3B3B39");
    expect(wallFromPreset("garage")).toBeNull();
  });

  it("produces walls that the design schema accepts", () => {
    for (const preset of ROOM_PRESETS) {
      const wall = wallFromPreset(preset.id, { withOptionalFurniture: true });
      const design = { schemaVersion: 1, wall, layout: { template: "free", gapMm: 60, mode: "free" }, items: [] };
      expect(WallDesignSchema.safeParse(design).success).toBe(true);
    }
  });
});

describe("createWall and clampWallSize", () => {
  it("creates a bare white wall with the default eye level and clearance", () => {
    expect(createWall({ widthMm: 3200, heightMm: 2600 })).toEqual({
      widthMm: 3200,
      heightMm: 2600,
      colorHex: DEFAULT_WALL_COLOR_HEX,
      eyeLevelMm: 1450,
      clearanceMm: 200,
    });
  });

  it("clamps a custom size to 100–800 cm by 200–400 cm in whole centimetres", () => {
    expect(clampWallSize({ widthMm: 3204, heightMm: 2596 })).toEqual({ widthMm: 3200, heightMm: 2600 });
    expect(clampWallSize({ widthMm: 500, heightMm: 1000 })).toEqual({ widthMm: 1000, heightMm: 2000 });
    expect(clampWallSize({ widthMm: 90000, heightMm: 90000 })).toEqual({ widthMm: 8000, heightMm: 4000 });
    expect(clampWallSize({ widthMm: Number.NaN, heightMm: Number.NaN })).toEqual({ widthMm: 1000, heightMm: 2000 });
  });
});

describe("WALL_COLORS", () => {
  it("lists the six content colours of 05", () => {
    expect(WALL_COLORS.map((color) => [color.id, color.name.en, color.hex])).toEqual([
      ["white", "White", "#F5F5F2"],
      ["warm-white", "Warm white", "#F1ECE3"],
      ["greige", "Greige", "#D8D2C6"],
      ["sage", "Sage", "#B9C0AB"],
      ["clay", "Clay", "#C8A894"],
      ["charcoal", "Charcoal", "#3B3B39"],
    ]);
    for (const color of WALL_COLORS) expect(color.name.ar).toMatch(ARABIC);
    expect(WALL_COLORS[0]?.hex).toBe(DEFAULT_WALL_COLOR_HEX);
  });
});

describe("LAYOUT_TEMPLATES", () => {
  it("lists the ten templates of 04 §5 with their generators and piece counts", () => {
    expect(LAYOUT_TEMPLATES.map((entry) => [entry.id, entry.generator, entry.pieceCount.min, entry.pieceCount.max])).toEqual([
      ["solo", "row", 1, 1],
      ["duo", "row", 2, 2],
      ["trio", "row", 3, 3],
      ["center-line", "row", 3, 6],
      ["grid-2x2", "grid", 4, 4],
      ["grid-2x3", "grid", 6, 6],
      ["grid-3x3", "grid", 9, 9],
      ["ladder", "column", 2, 3],
      ["eclectic-5", "preset", 5, 5],
      ["salon-7", "salon", 7, 7],
    ]);
  });

  it("carries the blueprint's names", () => {
    expect(LAYOUT_TEMPLATES.map((entry) => entry.name)).toEqual([
      { en: "The Statement", ar: "القطعة الواحدة" },
      { en: "The Pair", ar: "الثنائي" },
      { en: "The Trio", ar: "الثلاثي" },
      { en: "Center Line", ar: "على خط واحد" },
      { en: "The Grid 2×2", ar: "الشبكة 2×2" },
      { en: "The Grid 2×3", ar: "الشبكة 2×3" },
      { en: "The Grid 3×3", ar: "الشبكة 3×3" },
      { en: "The Column", ar: "العمودي" },
      { en: "The Eclectic", ar: "التكوين الحر" },
      { en: "The Salon", ar: "حائط المعرض" },
    ]);
  });

  it("says what each is best for, in both languages", () => {
    expect(LAYOUT_TEMPLATES.map((entry) => entry.bestFor.en)).toEqual([
      "Above a sofa, bed or console",
      "Above a bed or sideboard",
      "Above a sofa of 180 cm or more",
      "Long walls, mixed sizes",
      "Dining room, office",
      "Office, hallway",
      "Statement wall",
      "Narrow walls, beside doors, stairs",
      "Living rooms, creative spaces",
      "Large statement walls",
    ]);
    for (const entry of LAYOUT_TEMPLATES) expect(entry.bestFor.ar).toMatch(ARABIC);
  });

  it("gives every template default pieces it accepts, in slot order, at the default gap", () => {
    for (const entry of LAYOUT_TEMPLATES) {
      expect(templateAcceptsCount(entry, entry.slots.length)).toBe(true);
      expect(entry.slots.map((slot) => slot.slot)).toEqual(entry.slots.map((_, index) => index));
      expect(entry.defaultGapMm).toBe(60);
    }
  });

  it("carries the blueprint's default pieces", () => {
    const summary = (id: string) => getTemplate(id)?.slots.map((slot) => `${slot.size} ${slot.orientation}${slot.mounted ? " mounted" : ""}`);
    expect(summary("solo")).toEqual(["A2 portrait mounted"]);
    expect(summary("duo")).toEqual(["A3 portrait", "A3 portrait"]);
    expect(summary("trio")).toEqual(["A3 portrait mounted", "A3 portrait mounted", "A3 portrait mounted"]);
    expect(summary("center-line")?.slice().sort()).toEqual(["A2 portrait", "A3 portrait", "A3 portrait", "A4 portrait", "A4 portrait"]);
    expect(summary("grid-3x3")).toEqual(Array(9).fill("A4 portrait"));
    expect(summary("ladder")).toEqual(["A3 landscape", "A3 landscape"]);
    expect(summary("eclectic-5")).toEqual(["A2 portrait", "A3 landscape", "A3 landscape", "A4 portrait", "A4 portrait"]);
    expect(
      getTemplate("salon-7")
        ?.slots.map((slot) => slot.size)
        .sort(),
    ).toEqual(["A2", "A3", "A3", "A4", "A4", "A4", "A4"]);
    expect(new Set(getTemplate("salon-7")?.slots.map((slot) => slot.orientation)).size).toBe(2);
  });

  it("sets the grids' rows and columns and the salon's target aspect", () => {
    const params = (id: string) => getTemplate(id)?.params;
    expect(params("grid-2x2")).toEqual({ rows: 2, cols: 2 });
    expect(params("grid-2x3")).toEqual({ rows: 2, cols: 3 });
    expect(params("grid-3x3")).toEqual({ rows: 3, cols: 3 });
    expect(params("salon-7")).toEqual({ targetAspect: 1.5 });
    expect(params("trio")).toEqual({ align: "center" });
  });

  it("locks the spacing of the preset only", () => {
    expect(LAYOUT_TEMPLATES.filter((entry) => !entry.adjustableGap).map((entry) => entry.id)).toEqual(["eclectic-5"]);
  });

  it("authors the Eclectic's slots 60 mm apart without overlaps", () => {
    const eclectic = getTemplate("eclectic-5");
    if (eclectic?.generator !== "preset") throw new Error("eclectic-5 must be a preset");
    const rects = eclectic.slots.map((slot) => ({ id: String(slot.slot), xMm: slot.xMm, yMm: slot.yMm, outer: slot.outer }));
    expect(rects.some((a, i) => rects.some((b, j) => j > i && rectsOverlap(a, b)))).toBe(false);
    const gaps = gapsBetween(rects);
    expect(gaps).toHaveLength(6);
    expect(gaps.every((gap) => gap.gapMm === 60)).toBe(true);
    // Each slot's outer size is in its orientation.
    for (const slot of eclectic.slots) expect(slot.outer.w > slot.outer.h).toBe(slot.orientation === "landscape");
  });

  it("looks templates up by id and knows which piece counts they take", () => {
    expect(getTemplate("trio")?.name.en).toBe("The Trio");
    expect(getTemplate("nope")).toBeUndefined();
    expect(getTemplate(FREE_TEMPLATE_ID)).toBeUndefined();
    const centerLine = getTemplate("center-line");
    if (!centerLine) throw new Error("center-line is missing");
    expect([2, 3, 6, 7].map((count) => templateAcceptsCount(centerLine, count))).toEqual([false, true, true, false]);
  });
});
