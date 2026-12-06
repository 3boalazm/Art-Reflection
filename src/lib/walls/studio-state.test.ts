import { describe, expect, it } from "vitest";

import { FREE_TEMPLATE_ID } from "./templates";
import { WALL_LIMITS, WallDesignSchema, type Placed } from "./types";
import { blocksCart } from "./validate";
import {
  createStudioState,
  fitSuggestion,
  issuesOf,
  placedOf,
  readingOrder,
  reduceStudio,
  restoreStudio,
  serializeStudio,
  templatesFor,
  type ItemConfig,
  type StudioAction,
  type StudioEnv,
  type StudioState,
} from "./studio-state";

/** Seed outer sizes (06 §10), portrait: framed, and framed with a mount. */
const OUTER: Record<string, { plain: [number, number]; framed: [number, number]; mounted: [number, number] }> = {
  A4: { plain: [210, 297], framed: [250, 337], mounted: [337, 460] },
  A3: { plain: [297, 420], framed: [337, 460], mounted: [460, 634] },
  A2: { plain: [420, 594], framed: [460, 634], mounted: [634, 881] },
};
const SIZE_ORDER = ["A2", "A3", "A4"];
const SLUGS = new Set(["dunes", "nile", "reeds"]);

const env: StudioEnv = {
  outerOf(slug, config) {
    const size = OUTER[config.size];
    if (!SLUGS.has(slug) || !size) return null;
    if (config.mount !== null && config.frame === null) return null;
    const [w, h] = config.frame === null ? size.plain : config.mount === null ? size.framed : size.mounted;
    return { w, h };
  },
  smallerConfig(_slug, config) {
    const next = SIZE_ORDER[SIZE_ORDER.indexOf(config.size) + 1];
    return next ? { ...config, size: next } : null;
  },
  defaultConfig(slug) {
    return SLUGS.has(slug) ? { size: "A3", frame: "OAK", mount: null } : null;
  },
};

const A3: ItemConfig = { size: "A3", frame: "OAK", mount: null };
const A2_MOUNTED: ItemConfig = { size: "A2", frame: "OAK", mount: "WHITE" };

function run(actions: StudioAction[], from: StudioState = createStudioState()): StudioState {
  return actions.reduce((state, action) => reduceStudio(state, action, env), from);
}

function add(count: number, config: ItemConfig = A3): StudioAction[] {
  return Array.from({ length: count }, () => ({ type: "piece/add", artworkSlug: "dunes", config }) as const);
}

function errorCodes(state: StudioState): string[] {
  return issuesOf(state.design, env)
    .filter((issue) => issue.severity === "error")
    .map((issue) => issue.code);
}

describe("createStudioState", () => {
  it("starts on the living-room wall with its sofa and no pieces", () => {
    const state = createStudioState();
    expect(state.presetId).toBe("living-room");
    expect(state.design.wall).toMatchObject({ widthMm: 4000, heightMm: 2800 });
    expect(state.design.wall.furniture?.type).toBe("sofa");
    expect(state.design.items).toEqual([]);
    expect(WallDesignSchema.safeParse(state.design).success).toBe(true);
  });
});

describe("adding and removing pieces", () => {
  it("picks the template that takes the new count and hangs the group above the sofa", () => {
    const one = run(add(1));
    expect(one.design.layout).toMatchObject({ template: "solo", mode: "template" });
    expect(one.selectedId).toBe("p1");

    const three = run(add(3));
    expect(three.design.layout.template).toBe("trio");
    expect(three.design.items.map((item) => item.slot)).toEqual([0, 1, 2]);
    expect(errorCodes(three)).toEqual([]);

    // Three A3 frames (337 wide) with two 60 mm gaps, centred on a 4 m wall.
    const { placed } = placedOf(three.design, env);
    const groupWidth = 3 * 337 + 2 * WALL_LIMITS.defaultGapMm;
    expect(placed[0]?.xMm).toBe(Math.round((4000 - groupWidth) / 2));
    // Bottom edge 200 mm above the 850 mm sofa.
    expect((placed[0]?.yMm ?? 0) + 460).toBe(2800 - 850 - 200);
  });

  it("keeps every design it produces valid for the stored schema", () => {
    let state = createStudioState();
    for (const action of add(12)) {
      state = reduceStudio(state, action, env);
      expect(WallDesignSchema.safeParse(state.design).success).toBe(true);
    }
  });

  it("falls back to hand arrangement when no template takes the count, without moving what is hung", () => {
    const seven = run(add(7, { size: "A4", frame: "OAK", mount: null }));
    expect(seven.design.layout.template).toBe("salon-7");
    const eight = run(add(1, { size: "A4", frame: "OAK", mount: null }), seven);
    expect(eight.design.layout).toMatchObject({ template: FREE_TEMPLATE_ID, mode: "free" });
    expect(eight.notice).toBe("NO_TEMPLATE");
    expect(templatesFor(8)).toEqual([]);
    for (const before of seven.design.items) {
      const after = eight.design.items.find((item) => item.id === before.id);
      expect(after).toMatchObject({ xMm: before.xMm, yMm: before.yMm });
      expect(after?.slot).toBeUndefined();
    }
    // The newcomer lands on clear wall.
    expect(errorCodes(eight)).toEqual([]);
  });

  it("refuses the 21st piece and says why", () => {
    const full = run(add(WALL_LIMITS.maxPieces, { size: "A4", frame: null, mount: null }));
    expect(full.design.items).toHaveLength(WALL_LIMITS.maxPieces);
    const refused = run(add(1), full);
    expect(refused.design).toBe(full.design);
    expect(refused.notice).toBe("MAX_PIECES");
  });

  it("gives every piece its own id, also after one was removed", () => {
    const state = run([...add(3), { type: "piece/remove", id: "p2" }, ...add(1)]);
    expect(state.design.items.map((item) => item.id)).toEqual(["p1", "p3", "p4"]);
  });

  it("re-flows after a removal and clears the selection of the removed piece", () => {
    const state = run([...add(3), { type: "piece/select", id: "p2" }, { type: "piece/remove", id: "p2" }]);
    expect(state.selectedId).toBeNull();
    expect(state.design.layout.template).toBe("duo");
    expect(state.design.items).toHaveLength(2);
  });

  it("returns an emptied wall to template mode", () => {
    const state = run([...add(1), { type: "piece/nudge", id: "p1", dxMm: 100, dyMm: 0 }, { type: "piece/remove", id: "p1" }]);
    expect(state.design.layout.mode).toBe("template");
    expect(state.design.items).toEqual([]);
  });

  it("ignores an artwork or configuration that cannot be made", () => {
    const start = createStudioState();
    expect(reduceStudio(start, { type: "piece/add", artworkSlug: "gone", config: A3 }, env).design.items).toEqual([]);
    const bad: ItemConfig = { size: "A3", frame: null, mount: "WHITE" };
    expect(reduceStudio(start, { type: "piece/add", artworkSlug: "dunes", config: bad }, env).design.items).toEqual([]);
  });
});

describe("moving pieces", () => {
  it("switches to hand arrangement, snaps to the grid and drops template slots", () => {
    const state = run([...add(2), { type: "piece/nudge", id: "p1", dxMm: -13, dyMm: 0 }]);
    expect(state.design.layout).toMatchObject({ template: FREE_TEMPLATE_ID, mode: "free" });
    expect(state.design.items.every((item) => item.slot === undefined)).toBe(true);
    expect((state.design.items[0]?.xMm ?? 1) % WALL_LIMITS.snapMm).toBe(0);
    expect(state.selectedId).toBe("p1");
  });

  it("never lets a piece leave the wall", () => {
    const state = run([...add(1), { type: "piece/place", id: "p1", xMm: 99999, yMm: -500 }]);
    const item = state.design.items[0];
    expect(item).toMatchObject({ xMm: 4000 - 337, yMm: 0 });
    expect(errorCodes(state)).toEqual([]);
  });

  it("places by absolute position, so a drag does not accumulate rounding", () => {
    const start = run(add(1));
    const once = reduceStudio(start, { type: "piece/place", id: "p1", xMm: 1004, yMm: 506 }, env);
    const again = reduceStudio(once, { type: "piece/place", id: "p1", xMm: 1004, yMm: 506 }, env);
    expect(once.design.items[0]).toMatchObject({ xMm: 1000, yMm: 510 });
    expect(again.design).toBe(once.design);
  });

  it("reports an overlap as a blocking issue", () => {
    const state = run([...add(2), { type: "piece/place", id: "p2", xMm: 0, yMm: 0 }, { type: "piece/place", id: "p1", xMm: 100, yMm: 100 }]);
    const issues = issuesOf(state.design, env);
    expect(issues[0]).toMatchObject({ code: "OVERLAP", itemIds: ["p1", "p2"] });
    expect(blocksCart(issues)).toBe(true);
  });

  it("re-centres a hand-arranged group without changing its shape", () => {
    const moved = run([...add(2), { type: "piece/nudge", id: "p1", dxMm: -500, dyMm: 0 }, { type: "piece/nudge", id: "p2", dxMm: -500, dyMm: 0 }]);
    const centred = reduceStudio(moved, { type: "layout/recenter" }, env);
    const [a, b] = centred.design.items;
    const [beforeA, beforeB] = moved.design.items;
    expect((b?.xMm ?? 0) - (a?.xMm ?? 0)).toBe((beforeB?.xMm ?? 0) - (beforeA?.xMm ?? 0));
    const { placed } = placedOf(centred.design, env);
    const left = placed[0]?.xMm ?? 0;
    const right = (placed[1]?.xMm ?? 0) + 337;
    expect(Math.abs((left + right) / 2 - 2000)).toBeLessThanOrEqual(1);
    expect(centred.design.layout.mode).toBe("free");
  });
});

describe("changing a piece", () => {
  it("re-runs the layout in template mode", () => {
    const before = run(add(3));
    const after = reduceStudio(before, { type: "piece/config", id: "p2", config: A2_MOUNTED }, env);
    expect(after.design.layout.template).toBe("trio");
    expect(after.design.items[1]?.config).toEqual(A2_MOUNTED);
    expect(after.design.items[0]?.xMm).toBeLessThan(before.design.items[0]?.xMm ?? 0);
    expect(errorCodes(after)).toEqual([]);
  });

  it("keeps the piece's centre when arranged by hand", () => {
    const before = run([...add(1), { type: "piece/place", id: "p1", xMm: 1000, yMm: 500 }]);
    const after = reduceStudio(before, { type: "piece/config", id: "p1", config: { size: "A4", frame: "OAK", mount: null } }, env);
    const item = after.design.items[0];
    // 337 × 460 -> 250 × 337 around the same centre (rounded to whole millimetres).
    expect(item).toMatchObject({ xMm: 1000 + Math.round((337 - 250) / 2), yMm: 500 + Math.round((460 - 337) / 2) });
    expect(after.design.layout.mode).toBe("free");
  });

  it("clamps a piece that grew past the wall's edge", () => {
    const before = run([...add(1), { type: "piece/place", id: "p1", xMm: 4000, yMm: 0 }]);
    const after = reduceStudio(before, { type: "piece/config", id: "p1", config: A2_MOUNTED }, env);
    expect(after.design.items[0]).toMatchObject({ xMm: 4000 - 634, yMm: 0 });
  });

  it("ignores a configuration that cannot be made", () => {
    const before = run(add(1));
    const after = reduceStudio(before, { type: "piece/config", id: "p1", config: { size: "A9", frame: null, mount: null } }, env);
    expect(after.design).toBe(before.design);
  });
});

describe("layout controls", () => {
  it("only switches to a template that takes the piece count", () => {
    const three = run(add(3));
    expect(reduceStudio(three, { type: "layout/template", templateId: "grid-2x2" }, env).design).toBe(three.design);
    const ladder = reduceStudio(three, { type: "layout/template", templateId: "ladder" }, env);
    expect(ladder.design.layout.template).toBe("ladder");
    const xs = new Set(ladder.design.items.map((item) => item.xMm));
    expect(xs.size).toBe(1);
  });

  it("brings a hand-arranged wall back to a template", () => {
    const free = run([...add(3), { type: "piece/nudge", id: "p1", dxMm: 50, dyMm: 50 }]);
    const back = reduceStudio(free, { type: "layout/template", templateId: "trio" }, env);
    expect(back.design.layout.mode).toBe("template");
    expect(back.design.items).toEqual(run(add(3)).design.items);
  });

  it("re-flows with the new gap, in whole centimetres within the control's range", () => {
    const three = run(add(3));
    const wide = reduceStudio(three, { type: "layout/gap", gapMm: 124 }, env);
    expect(wide.design.layout.gapMm).toBe(120);
    const { placed } = placedOf(wide.design, env);
    expect((placed[1]?.xMm ?? 0) - ((placed[0]?.xMm ?? 0) + 337)).toBe(120);
    expect(reduceStudio(three, { type: "layout/gap", gapMm: 5000 }, env).design.layout.gapMm).toBe(200);
  });
});

describe("the wall", () => {
  it("clamps a custom size to the allowed range and keeps the furniture centred", () => {
    const state = run([{ type: "wall/size", widthMm: 1234, heightMm: 99999 }]);
    expect(state.design.wall).toMatchObject({ widthMm: 1230, heightMm: WALL_LIMITS.maxHeightMm });
    expect(state.design.wall.furniture).toMatchObject({ widthMm: 1230, centerXMm: 615 });
    expect(WallDesignSchema.safeParse(state.design).success).toBe(true);
  });

  it("re-anchors a template layout when the room changes and keeps the colour", () => {
    const state = run([...add(3), { type: "wall/color", colorHex: "#B9C0AB" }, { type: "wall/preset", presetId: "bedroom" }]);
    expect(state.presetId).toBe("bedroom");
    expect(state.design.wall).toMatchObject({ widthMm: 3600, colorHex: "#B9C0AB" });
    expect(state.design.wall.furniture?.type).toBe("bed");
    const { placed } = placedOf(state.design, env);
    expect((placed[0]?.yMm ?? 0) + 460).toBe(2700 - 1100 - 200);
  });

  it("keeps hand-placed pieces inside a wall that shrank", () => {
    const state = run([...add(1), { type: "piece/place", id: "p1", xMm: 3600, yMm: 100 }, { type: "wall/size", widthMm: 2000 }]);
    expect(state.design.items[0]).toMatchObject({ xMm: 2000 - 337, yMm: 100 });
  });

  it("refuses a colour that is not one of the wall colours", () => {
    const start = createStudioState();
    expect(reduceStudio(start, { type: "wall/color", colorHex: "#123456" }, env)).toBe(start);
  });

  it("removes and restores the room's furniture, including the hallway's optional console", () => {
    const bare = run([{ type: "wall/furniture", show: false }]);
    expect(bare.design.wall.furniture).toBeUndefined();
    expect(WallDesignSchema.safeParse(bare.design).success).toBe(true);
    expect(run([{ type: "wall/furniture", show: true }], bare).design.wall.furniture?.type).toBe("sofa");

    const hallway = run([{ type: "wall/preset", presetId: "hallway" }]);
    expect(hallway.design.wall.furniture).toBeUndefined();
    expect(run([{ type: "wall/furniture", show: true }], hallway).design.wall.furniture).toMatchObject({ type: "console", centerXMm: 1250 });
  });

  it("anchors at eye level once the furniture is gone", () => {
    const state = run([...add(1), { type: "wall/furniture", show: false }]);
    const { placed } = placedOf(state.design, env);
    expect((placed[0]?.yMm ?? 0) + 230).toBe(2800 - WALL_LIMITS.defaultEyeLevelMm);
  });
});

describe("make it fit", () => {
  // Three mounted A2 frames need 3 × 634 + 2 × gap: 1,902 mm before any gap.
  const tooWide = run([{ type: "wall/preset", presetId: "hallway" }, ...add(3, A2_MOUNTED)]);

  it("has nothing to offer when the layout already fits", () => {
    expect(fitSuggestion(run(add(3)).design, env)).toBeNull();
  });

  it("offers a tighter gap when that alone is enough", () => {
    const wide = run([...add(3, A2_MOUNTED), { type: "layout/gap", gapMm: 200 }, { type: "wall/size", widthMm: 2100 }]);
    expect(errorCodes(wide)).toContain("GROUP_LARGER_THAN_WALL");
    const fit = fitSuggestion(wide.design, env);
    expect(fit).toMatchObject({ strategy: "tighter-gap", configs: {} });
    const fixed = reduceStudio(wide, { type: "fit/apply" }, env);
    expect(fixed.design.layout.gapMm).toBe(fit?.gapMm);
    expect(errorCodes(fixed)).toEqual([]);
  });

  it("steps sizes down, keeping frame and mount, when the gap is not enough", () => {
    const narrow = reduceStudio(tooWide, { type: "wall/size", widthMm: 1500 }, env);
    expect(errorCodes(narrow)).toContain("GROUP_LARGER_THAN_WALL");
    const fit = fitSuggestion(narrow.design, env);
    expect(fit?.strategy).toBe("smaller-sizes");
    const fixed = reduceStudio(narrow, { type: "fit/apply" }, env);
    expect(fixed.design.items.map((item) => item.config)).toEqual([
      { size: "A3", frame: "OAK", mount: "WHITE" },
      { size: "A3", frame: "OAK", mount: "WHITE" },
      { size: "A3", frame: "OAK", mount: "WHITE" },
    ]);
    expect(errorCodes(fixed)).toEqual([]);
  });

  it("offers nothing for a wall arranged by hand", () => {
    const free = reduceStudio(tooWide, { type: "piece/nudge", id: "p1", dxMm: 10, dyMm: 0 }, env);
    expect(fitSuggestion(free.design, env)).toBeNull();
  });
});

describe("the wall's name", () => {
  it("stores a typed name, cut to what the cart accepts, and drops an emptied one", () => {
    const named = run([{ type: "title", title: "x".repeat(80) }]);
    expect(named.design.title).toHaveLength(60);
    const cleared = run([{ type: "title", title: "" }], named);
    expect("title" in cleared.design).toBe(false);
    expect(WallDesignSchema.safeParse(cleared.design).success).toBe(true);
  });
});

describe("notices and reset", () => {
  it("clears a notice on the next action", () => {
    const eight = run(add(8, { size: "A4", frame: "OAK", mount: null }));
    expect(eight.notice).toBe("NO_TEMPLATE");
    expect(reduceStudio(eight, { type: "piece/select", id: null }, env).notice).toBeNull();
  });

  it("starts over from the default wall", () => {
    const state = run([...add(3), { type: "wall/preset", presetId: "bedroom" }, { type: "reset" }]);
    expect(state).toEqual(createStudioState());
  });
});

describe("readingOrder", () => {
  const at = (id: string, xMm: number, yMm: number, w = 300, h = 400): Placed => ({ id, xMm, yMm, outer: { w, h } });

  it("reads rows from the top and each row from the left, whatever the input order", () => {
    const placed = [at("d", 400, 500), at("b", 400, 0), at("c", 0, 520), at("a", 0, 30)];
    expect(readingOrder(placed)).toEqual(["a", "b", "c", "d"]);
  });

  it("keeps a centre-aligned row of mixed heights together", () => {
    const placed = [at("tall", 400, 0, 300, 600), at("short-left", 0, 150, 300, 300), at("short-right", 800, 150, 300, 300)];
    expect(readingOrder(placed)).toEqual(["short-left", "tall", "short-right"]);
  });

  it("returns every id exactly once", () => {
    const state = run(add(7, { size: "A4", frame: "OAK", mount: null }));
    const order = readingOrder(placedOf(state.design, env).placed);
    expect([...order].sort()).toEqual(state.design.items.map((item) => item.id).sort());
  });
});

describe("saving and restoring", () => {
  it("round-trips a design", () => {
    const state = run([...add(3), { type: "piece/nudge", id: "p2", dxMm: 0, dyMm: -100 }, { type: "title", title: "Hall" }]);
    const restored = restoreStudio(serializeStudio(state), env);
    expect(restored?.design).toEqual(state.design);
    expect(restored?.presetId).toBe("living-room");
    expect(restored?.selectedId).toBeNull();
  });

  it.each([
    ["nothing", null],
    ["text that is not JSON", "{not json"],
    ["another version", JSON.stringify({ v: 99, design: createStudioState().design })],
    ["a design with an unknown field", JSON.stringify({ v: 1, design: { ...createStudioState().design, priceMinor: 1 } })],
    ["a list", "[]"],
  ])("rejects %s", (_label, raw) => {
    expect(restoreStudio(raw, env)).toBeNull();
  });

  it("drops pieces whose artwork is gone and settles the layout for what is left", () => {
    const state = run(add(3));
    const saved = JSON.parse(serializeStudio(state)) as { design: { items: { artworkSlug: string }[] } };
    const second = saved.design.items[1];
    if (second) second.artworkSlug = "withdrawn";
    const restored = restoreStudio(JSON.stringify(saved), env);
    expect(restored?.design.items.map((item) => item.id)).toEqual(["p1", "p3"]);
    expect(restored?.design.layout.template).toBe("duo");
    expect(restored ? errorCodes(restored) : ["missing"]).toEqual([]);
  });

  it("moves a piece whose configuration is no longer sold to the artwork's default", () => {
    const state = run(add(1));
    const saved = JSON.parse(serializeStudio(state)) as { design: { items: { config: ItemConfig }[] } };
    const first = saved.design.items[0];
    if (first) first.config = { size: "A0", frame: "GOLD", mount: null };
    const restored = restoreStudio(JSON.stringify(saved), env);
    expect(restored?.design.items[0]?.config).toEqual({ size: "A3", frame: "OAK", mount: null });
  });

  it("replaces an unknown wall colour and forgets an unknown room", () => {
    const state = createStudioState();
    const raw = JSON.stringify({ v: 1, presetId: "attic", design: { ...state.design, wall: { ...state.design.wall, colorHex: "#ABCDEF" } } });
    const restored = restoreStudio(raw, env);
    expect(restored?.presetId).toBeNull();
    expect(restored?.design.wall.colorHex).toBe("#F5F5F2");
  });

  it("pulls hand-placed pieces back inside the saved wall", () => {
    const state = run([...add(1), { type: "piece/place", id: "p1", xMm: 500, yMm: 500 }]);
    const saved = JSON.parse(serializeStudio(state)) as { design: { items: { xMm: number }[] } };
    const first = saved.design.items[0];
    if (first) first.xMm = 9000;
    const restored = restoreStudio(JSON.stringify(saved), env);
    expect(restored?.design.items[0]?.xMm).toBe(4000 - 337);
  });
});
