/**
 * Wall Studio state (04 §5): every change the tool makes to a wall design, as
 * one pure reducer. No React, no storage, no pricing: the caller hands in an
 * `env` that answers "how large is this piece?" (always from
 * `resolveConfiguration()`), so the engine never computes a frame size itself.
 *
 * Two layout modes (04 §2). `template`: a generator places the pieces and any
 * change re-flows them. `free`: the customer placed them by hand, so a change
 * only keeps each piece inside the wall.
 */
import type { Rect } from "@/lib/types";

import { boundingBox, clampToWall, moveItem, rectsOverlap, toPlaced } from "./geometry";
import { anchorGroup, anchorOffset, generateLayout, recenter, suggestFit } from "./layout";
import { DEFAULT_WALL_COLOR_HEX, WALL_COLORS, clampWallSize, getRoomPreset, wallFromPreset } from "./presets";
import { FREE_TEMPLATE_ID, LAYOUT_TEMPLATES, getTemplate, templateAcceptsCount, type LayoutTemplate } from "./templates";
import { WALL_LIMITS, WallDesignSchema, type Issue, type Piece, type Placed, type WallDesign, type WallItem, type WallSpec } from "./types";
import { canAddPiece, validateDesign } from "./validate";

export type ItemConfig = WallItem["config"];

/** What the reducer needs to know about products. Built from the catalog by the caller. */
export interface StudioEnv {
  /** The finished (outer) size of this artwork in this configuration; null when it cannot be made. */
  outerOf(artworkSlug: string, config: ItemConfig): Rect | null;
  /** The same piece one size down with the same frame and mount; null when there is none. */
  smallerConfig(artworkSlug: string, config: ItemConfig): ItemConfig | null;
  /** A configuration the artwork can be sold in today; null when the artwork is gone. */
  defaultConfig(artworkSlug: string): ItemConfig | null;
}

/** Why the last action did less than asked, for the interface to say out loud. */
export type StudioNotice = "MAX_PIECES" | "NO_TEMPLATE";

export interface StudioState {
  design: WallDesign;
  /** The room the wall started from: the source of its furniture. */
  presetId: string | null;
  selectedId: string | null;
  notice: StudioNotice | null;
}

export type StudioAction =
  | { type: "wall/preset"; presetId: string }
  | { type: "wall/size"; widthMm?: number; heightMm?: number }
  | { type: "wall/color"; colorHex: string }
  | { type: "wall/furniture"; show: boolean }
  | { type: "piece/add"; artworkSlug: string; config: ItemConfig }
  | { type: "piece/remove"; id: string }
  | { type: "piece/config"; id: string; config: ItemConfig }
  | { type: "piece/select"; id: string | null }
  | { type: "piece/nudge"; id: string; dxMm: number; dyMm: number; snapMm?: number }
  | { type: "piece/place"; id: string; xMm: number; yMm: number; snapMm?: number }
  | { type: "layout/template"; templateId: string }
  | { type: "layout/gap"; gapMm: number }
  | { type: "layout/recenter" }
  | { type: "fit/apply" }
  | { type: "title"; title: string }
  | { type: "reset" };

export const DEFAULT_PRESET_ID = "living-room";

/** The spacing control: whole centimetres, from touching to 20 cm. */
export const GAP_RANGE = { minMm: 0, maxMm: 200, stepMm: WALL_LIMITS.snapMm } as const;

/** The longest wall name the cart accepts (`AddWallSchema`). */
export const WALL_NAME_MAX = 60;

/** The template an empty wall waits with: the first piece becomes a statement piece. */
const EMPTY_TEMPLATE_ID = "solo";

export function createStudioState(): StudioState {
  const wall = wallFromPreset(DEFAULT_PRESET_ID) ?? {
    widthMm: 4000,
    heightMm: 2800,
    colorHex: DEFAULT_WALL_COLOR_HEX,
    eyeLevelMm: WALL_LIMITS.defaultEyeLevelMm,
    clearanceMm: WALL_LIMITS.defaultClearanceMm,
  };
  return {
    design: {
      schemaVersion: 1,
      wall,
      layout: { template: EMPTY_TEMPLATE_ID, gapMm: WALL_LIMITS.defaultGapMm, mode: "template" },
      items: [],
    },
    presetId: DEFAULT_PRESET_ID,
    selectedId: null,
    notice: null,
  };
}

// ---- Reading a design ----

/** The design's pieces with their resolved sizes. A piece that cannot be made is left out and listed. */
export function placedOf(design: WallDesign, env: StudioEnv): { placed: Placed[]; unavailableIds: string[] } {
  const placed: Placed[] = [];
  const unavailableIds: string[] = [];
  for (const item of design.items) {
    const outer = env.outerOf(item.artworkSlug, item.config);
    if (outer) placed.push(toPlaced(item, outer));
    else unavailableIds.push(item.id);
  }
  return { placed, unavailableIds };
}

/** Every rule of 04 §8 for this design, blocking issues first. */
export function issuesOf(design: WallDesign, env: StudioEnv): Issue[] {
  const { placed, unavailableIds } = placedOf(design, env);
  const unavailable: Issue[] = unavailableIds.map((id) => ({ code: "UNAVAILABLE", severity: "error", itemIds: [id] }));
  return [...unavailable, ...validateDesign(placed, design.wall)];
}

/** The built-in templates that take this many pieces. */
export function templatesFor(count: number): LayoutTemplate[] {
  return LAYOUT_TEMPLATES.filter((template) => templateAcceptsCount(template, count));
}

/**
 * Piece ids in reading order for a wall that never mirrors: rows from the top,
 * each row from the left. A piece joins a row when its centre sits within the
 * height of the piece that opened the row.
 */
export function readingOrder(placed: readonly Placed[]): string[] {
  const byTop = [...placed].sort((a, b) => a.yMm - b.yMm || a.xMm - b.xMm);
  const ordered: string[] = [];
  const taken = new Set<string>();
  for (const lead of byTop) {
    if (taken.has(lead.id)) continue;
    const bottom = lead.yMm + lead.outer.h;
    const row = byTop.filter((item) => {
      if (taken.has(item.id)) return false;
      const centre = item.yMm + item.outer.h / 2;
      return item === lead || (centre >= lead.yMm && centre <= bottom);
    });
    row.sort((a, b) => a.xMm - b.xMm || a.yMm - b.yMm);
    for (const item of row) {
      taken.add(item.id);
      ordered.push(item.id);
    }
  }
  return ordered;
}

export interface StudioFit {
  strategy: "tighter-gap" | "smaller-sizes";
  gapMm: number;
  /** New configurations for the pieces that change size. */
  configs: Record<string, ItemConfig>;
}

/**
 * "Make it fit" for a template layout that is larger than its wall: a tighter
 * gap when that is enough, otherwise smaller sizes. Null when the layout
 * already fits, was arranged by hand, or only removing pieces would help.
 */
export function fitSuggestion(design: WallDesign, env: StudioEnv): StudioFit | null {
  if (design.layout.mode !== "template" || !getTemplate(design.layout.template)) return null;
  const { placed, unavailableIds } = placedOf(design, env);
  if (placed.length === 0 || unavailableIds.length > 0) return null;

  // The engine steps sizes down by outer rect; this keeps the configuration behind each step.
  const configOf = new Map<string, ItemConfig>();
  const slugOf = new Map<string, string>();
  for (const item of design.items) {
    slugOf.set(item.id, item.artworkSlug);
    configOf.set(sizeKey(item.id, env.outerOf(item.artworkSlug, item.config)), item.config);
  }
  const smaller = (piece: Piece): Piece | null => {
    const slug = slugOf.get(piece.id);
    const config = configOf.get(sizeKey(piece.id, piece.outer));
    if (!slug || !config) return null;
    const next = env.smallerConfig(slug, config);
    const outer = next ? env.outerOf(slug, next) : null;
    if (!next || !outer) return null;
    configOf.set(sizeKey(piece.id, outer), next);
    return { id: piece.id, outer };
  };

  const pieces: Piece[] = placed.map((item) => ({ id: item.id, outer: item.outer }));
  const fit = suggestFit(pieces, design.layout.template, design.wall, { gapMm: design.layout.gapMm, smaller });
  if (!fit.fits || (fit.strategy !== "tighter-gap" && fit.strategy !== "smaller-sizes")) return null;

  const configs: Record<string, ItemConfig> = {};
  for (const piece of fit.pieces) {
    if (!fit.resizedIds.includes(piece.id)) continue;
    const config = configOf.get(sizeKey(piece.id, piece.outer));
    if (!config) return null;
    configs[piece.id] = config;
  }
  return { strategy: fit.strategy, gapMm: fit.gapMm, configs };
}

function sizeKey(id: string, outer: Rect | null): string {
  return outer ? `${id}:${outer.w}x${outer.h}` : `${id}:none`;
}

// ---- Writing a design ----

function cleanConfig(config: ItemConfig): ItemConfig {
  return { size: config.size, frame: config.frame, mount: config.mount };
}

function nextItemId(items: readonly WallItem[]): string {
  let highest = 0;
  for (const item of items) {
    const match = /^p(\d+)$/.exec(item.id);
    if (match?.[1]) highest = Math.max(highest, Number(match[1]));
  }
  return `p${highest + 1}`;
}

/** Copies positions (and template slots) from the engine back onto the stored items. */
function withPositions(items: readonly WallItem[], placed: readonly Placed[], keepSlots: boolean): WallItem[] {
  const byId = new Map(placed.map((entry) => [entry.id, entry]));
  return items.map((item) => {
    const at = byId.get(item.id);
    const next: WallItem = {
      id: item.id,
      artworkSlug: item.artworkSlug,
      config: item.config,
      xMm: Math.round(at?.xMm ?? item.xMm),
      yMm: Math.round(at?.yMm ?? item.yMm),
    };
    const slot = keepSlots ? (at ? at.slot : item.slot) : undefined;
    if (slot !== undefined) next.slot = slot;
    return next;
  });
}

function clampGap(gapMm: number): number {
  if (!Number.isFinite(gapMm)) return WALL_LIMITS.defaultGapMm;
  const snapped = Math.round(gapMm / GAP_RANGE.stepMm) * GAP_RANGE.stepMm;
  return Math.min(Math.max(snapped, GAP_RANGE.minMm), GAP_RANGE.maxMm);
}

/** The current template when it takes this many pieces, otherwise the first one that does. */
function pickTemplate(count: number, currentId: string): LayoutTemplate | null {
  const current = getTemplate(currentId);
  if (current && templateAcceptsCount(current, count)) return current;
  return templatesFor(count)[0] ?? null;
}

/** Template mode: run the generator and anchor the group on the wall. */
function relayout(design: WallDesign, env: StudioEnv): WallDesign {
  if (design.layout.mode !== "template" || !getTemplate(design.layout.template)) return design;
  const { placed, unavailableIds } = placedOf(design, env);
  if (placed.length === 0 || unavailableIds.length > 0) return design;
  const pieces: Piece[] = placed.map((item) => ({ id: item.id, outer: item.outer }));
  const group = generateLayout(design.layout.template, pieces, { gapMm: design.layout.gapMm });
  return { ...design, items: withPositions(design.items, anchorGroup(group, design.wall), true) };
}

/** Free mode: nothing moves except what would otherwise be outside the wall. */
function keepInside(design: WallDesign, env: StudioEnv): WallDesign {
  const { placed } = placedOf(design, env);
  const clamped = placed.map((item) => clampToWall(item, design.wall));
  return { ...design, items: withPositions(design.items, clamped, false) };
}

function reflow(design: WallDesign, env: StudioEnv): WallDesign {
  return design.layout.mode === "template" ? relayout(design, env) : keepInside(design, env);
}

function toFree(design: WallDesign): WallDesign {
  if (design.layout.mode === "free") return design;
  return {
    ...design,
    layout: { template: FREE_TEMPLATE_ID, gapMm: design.layout.gapMm, mode: "free" },
    items: withPositions(design.items, [], false),
  };
}

/**
 * Where a new piece goes on a hand-arranged wall: on its own anchor when that
 * is clear, otherwise beside the group (right, left, above, below). When no
 * spot is clear it lands on the anchor and validation reports the overlap.
 */
function freeSpot(placed: readonly Placed[], outer: Rect, wall: WallSpec, gapMm: number): { xMm: number; yMm: number } {
  const alone = anchorOffset({ widthMm: outer.w, heightMm: outer.h }, wall);
  const candidates: { xMm: number; yMm: number }[] = [{ xMm: alone.dxMm, yMm: alone.dyMm }];
  const bounds = boundingBox(placed);
  if (bounds) {
    const midY = Math.round(bounds.yMm + (bounds.heightMm - outer.h) / 2);
    const midX = Math.round(bounds.xMm + (bounds.widthMm - outer.w) / 2);
    candidates.push(
      { xMm: bounds.xMm + bounds.widthMm + gapMm, yMm: midY },
      { xMm: bounds.xMm - gapMm - outer.w, yMm: midY },
      { xMm: midX, yMm: bounds.yMm - gapMm - outer.h },
      { xMm: midX, yMm: bounds.yMm + bounds.heightMm + gapMm },
    );
  }
  for (const spot of candidates) {
    const probe: Placed = { id: "", xMm: spot.xMm, yMm: spot.yMm, outer };
    const inside = clampToWall(probe, wall) === probe;
    if (inside && !placed.some((other) => rectsOverlap(other, probe))) return spot;
  }
  const fallback = clampToWall({ id: "", xMm: alone.dxMm, yMm: alone.dyMm, outer }, wall);
  return { xMm: fallback.xMm, yMm: fallback.yMm };
}

/** After the piece count changed: keep or pick a template, or fall back to hand arrangement. */
function settle(design: WallDesign, env: StudioEnv): { design: WallDesign; notice: StudioNotice | null } {
  const count = design.items.length;
  if (count === 0) {
    return {
      design: { ...design, layout: { template: EMPTY_TEMPLATE_ID, gapMm: design.layout.gapMm, mode: "template" } },
      notice: null,
    };
  }
  if (design.layout.mode === "free") return { design: keepInside(design, env), notice: null };
  const template = pickTemplate(count, design.layout.template);
  if (!template) return { design: keepInside(toFree(design), env), notice: "NO_TEMPLATE" };
  return {
    design: relayout({ ...design, layout: { template: template.id, gapMm: design.layout.gapMm, mode: "template" } }, env),
    notice: null,
  };
}

function fitFurniture(wall: WallSpec): WallSpec {
  const { furniture } = wall;
  if (!furniture) return wall;
  return {
    ...wall,
    furniture: {
      type: furniture.type,
      widthMm: Math.min(furniture.widthMm, wall.widthMm),
      heightMm: Math.min(furniture.heightMm, wall.heightMm),
      centerXMm: Math.round(wall.widthMm / 2),
    },
  };
}

function withoutFurniture(wall: WallSpec): WallSpec {
  return {
    widthMm: wall.widthMm,
    heightMm: wall.heightMm,
    colorHex: wall.colorHex,
    eyeLevelMm: wall.eyeLevelMm,
    clearanceMm: wall.clearanceMm,
  };
}

function isWallColor(colorHex: string): boolean {
  return WALL_COLORS.some((color) => color.hex === colorHex);
}

export function reduceStudio(state: StudioState, action: StudioAction, env: StudioEnv): StudioState {
  const { design } = state;
  // A notice describes one action: the next action clears it.
  const base: StudioState = state.notice === null ? state : { ...state, notice: null };

  switch (action.type) {
    case "wall/preset": {
      const wall = wallFromPreset(action.presetId, { colorHex: design.wall.colorHex });
      if (!wall) return base;
      return { ...base, presetId: action.presetId, design: reflow({ ...design, wall }, env) };
    }

    case "wall/size": {
      const size = clampWallSize({
        widthMm: action.widthMm ?? design.wall.widthMm,
        heightMm: action.heightMm ?? design.wall.heightMm,
      });
      if (size.widthMm === design.wall.widthMm && size.heightMm === design.wall.heightMm) return base;
      const wall = fitFurniture({ ...design.wall, ...size });
      return { ...base, design: reflow({ ...design, wall }, env) };
    }

    case "wall/color": {
      if (!isWallColor(action.colorHex) || action.colorHex === design.wall.colorHex) return base;
      return { ...base, design: { ...design, wall: { ...design.wall, colorHex: action.colorHex } } };
    }

    case "wall/furniture": {
      if (!action.show) {
        if (!design.wall.furniture) return base;
        return { ...base, design: reflow({ ...design, wall: withoutFurniture(design.wall) }, env) };
      }
      const preset = state.presetId ? getRoomPreset(state.presetId) : undefined;
      const furniture = preset?.furniture ?? preset?.optionalFurniture;
      if (!furniture || design.wall.furniture) return base;
      const wall = fitFurniture({ ...design.wall, furniture: { ...furniture, centerXMm: 0 } });
      return { ...base, design: reflow({ ...design, wall }, env) };
    }

    case "piece/add": {
      if (!canAddPiece(design.items.length)) return { ...base, notice: "MAX_PIECES" };
      const config = cleanConfig(action.config);
      const outer = env.outerOf(action.artworkSlug, config);
      if (!outer) return base;
      const id = nextItemId(design.items);
      // Decided before the piece joins: a wall that is leaving template mode keeps what is already hung.
      const staysTemplate = design.layout.mode === "template" && pickTemplate(design.items.length + 1, design.layout.template) !== null;
      const at = staysTemplate
        ? { xMm: 0, yMm: 0 }
        : freeSpot(placedOf(design, env).placed, outer, design.wall, design.layout.gapMm);
      const item: WallItem = { id, artworkSlug: action.artworkSlug, config, xMm: at.xMm, yMm: at.yMm };
      const settled = settle({ ...design, items: [...design.items, item] }, env);
      return { ...base, design: settled.design, notice: settled.notice, selectedId: id };
    }

    case "piece/remove": {
      if (!design.items.some((item) => item.id === action.id)) return base;
      const settled = settle({ ...design, items: design.items.filter((item) => item.id !== action.id) }, env);
      return {
        ...base,
        design: settled.design,
        notice: settled.notice,
        selectedId: state.selectedId === action.id ? null : state.selectedId,
      };
    }

    case "piece/config": {
      const current = design.items.find((item) => item.id === action.id);
      if (!current) return base;
      const config = cleanConfig(action.config);
      const before = env.outerOf(current.artworkSlug, current.config);
      const after = env.outerOf(current.artworkSlug, config);
      if (!after) return base;
      const items = design.items.map((item) => {
        if (item.id !== action.id) return item;
        if (design.layout.mode === "template" || !before) return { ...item, config };
        // By hand: the piece grows or shrinks around its own centre.
        return {
          ...item,
          config,
          xMm: Math.round(item.xMm + (before.w - after.w) / 2),
          yMm: Math.round(item.yMm + (before.h - after.h) / 2),
        };
      });
      return { ...base, design: reflow({ ...design, items }, env) };
    }

    case "piece/select": {
      const id = action.id !== null && design.items.some((item) => item.id === action.id) ? action.id : null;
      return id === base.selectedId ? base : { ...base, selectedId: id };
    }

    case "piece/nudge":
    case "piece/place": {
      const { placed } = placedOf(design, env);
      const current = placed.find((item) => item.id === action.id);
      if (!current) return base;
      const dxMm = action.type === "piece/nudge" ? action.dxMm : action.xMm - current.xMm;
      const dyMm = action.type === "piece/nudge" ? action.dyMm : action.yMm - current.yMm;
      const moved = moveItem(placed, action.id, dxMm, dyMm, design.wall, { snapMm: action.snapMm ?? WALL_LIMITS.snapMm });
      const selected = base.selectedId === action.id ? base : { ...base, selectedId: action.id };
      // Nothing moved (already against the wall's edge): the layout stays as it was.
      if (moved === placed) return selected;
      const free = toFree(design);
      return { ...selected, design: { ...free, items: withPositions(free.items, moved, false) } };
    }

    case "layout/template": {
      const template = getTemplate(action.templateId);
      if (!template || !templateAcceptsCount(template, design.items.length)) return base;
      const layout = { template: template.id, gapMm: design.layout.gapMm, mode: "template" as const };
      return { ...base, design: relayout({ ...design, layout }, env) };
    }

    case "layout/gap": {
      const gapMm = clampGap(action.gapMm);
      if (gapMm === design.layout.gapMm) return base;
      return { ...base, design: relayout({ ...design, layout: { ...design.layout, gapMm } }, env) };
    }

    case "layout/recenter": {
      const { placed } = placedOf(design, env);
      const centred = recenter(placed, design.wall);
      if (centred === placed) return base;
      return { ...base, design: { ...design, items: withPositions(design.items, centred, design.layout.mode === "template") } };
    }

    case "fit/apply": {
      const fit = fitSuggestion(design, env);
      if (!fit) return base;
      const items = design.items.map((item) => {
        const config = fit.configs[item.id];
        return config ? { ...item, config } : item;
      });
      return { ...base, design: relayout({ ...design, items, layout: { ...design.layout, gapMm: fit.gapMm } }, env) };
    }

    case "title": {
      const title = action.title.slice(0, WALL_NAME_MAX);
      if (title === (design.title ?? "")) return base;
      const next: WallDesign = { schemaVersion: 1, wall: design.wall, layout: design.layout, items: design.items };
      if (title !== "") next.title = title;
      return { ...base, design: next };
    }

    case "reset":
      return createStudioState();
  }
}

// ---- Saving and restoring ----

/** Bump when the saved shape changes: an older save is then ignored, never misread. */
export const STUDIO_SAVE_VERSION = 1;

export function serializeStudio(state: StudioState): string {
  return JSON.stringify({ v: STUDIO_SAVE_VERSION, presetId: state.presetId, design: state.design });
}

/**
 * Reads a saved studio back. Anything that is not a valid design of this
 * version gives null. Pieces whose artwork is gone are dropped; a piece whose
 * configuration is no longer sold takes the artwork's current default. The
 * layout is then re-run (template) or kept inside the wall (by hand), because
 * sizes may have changed since the save.
 */
export function restoreStudio(raw: string | null | undefined, env: StudioEnv): StudioState | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const saved = parsed as { v?: unknown; presetId?: unknown; design?: unknown };
  if (saved.v !== STUDIO_SAVE_VERSION) return null;
  const result = WallDesignSchema.safeParse(saved.design);
  if (!result.success) return null;

  const stored = result.data;
  const items: WallItem[] = [];
  for (const item of stored.items) {
    const config = env.outerOf(item.artworkSlug, item.config) ? item.config : env.defaultConfig(item.artworkSlug);
    if (!config || !env.outerOf(item.artworkSlug, config)) continue;
    items.push({ ...item, config: cleanConfig(config) });
  }

  const wall: WallSpec = fitFurniture({
    ...stored.wall,
    colorHex: isWallColor(stored.wall.colorHex) ? stored.wall.colorHex : DEFAULT_WALL_COLOR_HEX,
  });
  const template = stored.layout.mode === "template" ? getTemplate(stored.layout.template) : undefined;
  const fitsTemplate = !!template && templateAcceptsCount(template, items.length);
  // A saved template that no longer takes the pieces left over is settled like any other count change.
  const layout: WallDesign["layout"] =
    stored.layout.mode === "free"
      ? { template: FREE_TEMPLATE_ID, gapMm: clampGap(stored.layout.gapMm), mode: "free" }
      : { template: fitsTemplate ? stored.layout.template : EMPTY_TEMPLATE_ID, gapMm: clampGap(stored.layout.gapMm), mode: "template" };

  const design: WallDesign = { schemaVersion: 1, wall, layout, items };
  const title = stored.title?.slice(0, WALL_NAME_MAX);
  if (title) design.title = title;

  const settled = settle(design, env);
  const presetId = typeof saved.presetId === "string" && getRoomPreset(saved.presetId) ? saved.presetId : null;
  return { design: settled.design, presetId, selectedId: null, notice: null };
}
