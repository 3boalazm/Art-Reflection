/**
 * Layout engine (04 §6): generators position pieces around a local origin,
 * `anchorGroup` moves the group onto the wall, `suggestFit` powers "Make it
 * fit". Deterministic: the same input always gives the same layout, on the
 * client and on the server (no randomness, only correctly-rounded float ops).
 */
import { boundingBox, minWallWidth, rectsOverlap, translate } from "./geometry";
import { getTemplate, type LayoutTemplate, type PresetSlot } from "./templates";
import { WALL_LIMITS, type LayoutGroup, type Piece, type Placed, type WallSpec } from "./types";

interface Pos {
  x: number;
  y: number;
}

function cleanGap(gapMm: number): number {
  return Number.isFinite(gapMm) ? Math.max(0, Math.round(gapMm)) : WALL_LIMITS.defaultGapMm;
}

function widest(pieces: readonly Piece[]): number {
  return pieces.reduce((max, piece) => Math.max(max, piece.outer.w), 0);
}

function tallest(pieces: readonly Piece[]): number {
  return pieces.reduce((max, piece) => Math.max(max, piece.outer.h), 0);
}

// ---- Generators: each returns one position per piece, in input order ----

/** Left to right in slot order, aligned on centres, tops or bottoms. */
function layoutRow(pieces: readonly Piece[], gap: number, align: "center" | "top" | "bottom"): Pos[] {
  const rowH = tallest(pieces);
  let x = 0;
  return pieces.map((piece) => {
    const free = rowH - piece.outer.h;
    const pos = { x, y: align === "top" ? 0 : align === "bottom" ? free : Math.round(free / 2) };
    x += piece.outer.w + gap;
    return pos;
  });
}

/** Cell = largest width × largest height; each piece is centred in its cell; filled row by row. */
function layoutGrid(pieces: readonly Piece[], gap: number, cols: number): Pos[] {
  const columns = Math.max(1, Math.round(cols));
  const cellW = widest(pieces);
  const cellH = tallest(pieces);
  // Pieces beyond rows × cols continue into further rows rather than being dropped.
  return pieces.map((piece, index) => ({
    x: (index % columns) * (cellW + gap) + Math.round((cellW - piece.outer.w) / 2),
    y: Math.floor(index / columns) * (cellH + gap) + Math.round((cellH - piece.outer.h) / 2),
  }));
}

/** A vertical stack on a shared centre axis. */
function layoutColumn(pieces: readonly Piece[], gap: number): Pos[] {
  const columnW = widest(pieces);
  let y = 0;
  return pieces.map((piece) => {
    const pos = { x: Math.round((columnW - piece.outer.w) / 2), y };
    y += piece.outer.h + gap;
    return pos;
  });
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function union(a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

/** True when two boxes are at least `gap` apart on one axis, so a clean strip of wall separates them. */
function keepsGap(a: Box, b: Box, gap: number): boolean {
  const dx = Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w);
  const dy = Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h);
  return dx >= gap || dy >= gap;
}

/** The twelve places a `w × h` piece can sit against one placed box: four sides × start, centre, end. */
function candidatesAround(box: Box, w: number, h: number, gap: number): Pos[] {
  const ys = [box.y, Math.round(box.y + (box.h - h) / 2), box.y + box.h - h];
  const xs = [box.x, Math.round(box.x + (box.w - w) / 2), box.x + box.w - w];
  return [
    ...ys.map((y) => ({ x: box.x + box.w + gap, y })), // right
    ...xs.map((x) => ({ x, y: box.y + box.h + gap })), // below
    ...ys.map((y) => ({ x: box.x - gap - w, y })), // left
    ...xs.map((x) => ({ x, y: box.y - gap - h })), // above
  ];
}

/**
 * Deterministic greedy packing (04 §6 "salon"). Largest piece first at the
 * origin; every next piece takes the lowest-scoring free spot beside a placed
 * one. The blueprint says the score terms are "normalized" without saying how:
 * growth is a share of all the pieces' area (the same yardstick at every step,
 * so the first placements are not pushed into a tall stack), distance a share
 * of the current bounding box's diagonal, and the aspect error a share of the
 * target aspect.
 */
function layoutSalon(pieces: readonly Piece[], gap: number, targetAspect: number): Pos[] {
  const target = Number.isFinite(targetAspect) && targetAspect > 0 ? targetAspect : 1.5;
  // Largest area first; `sort` is stable, so ties keep slot order.
  const order = pieces.map((piece, index) => ({ piece, index })).sort((a, b) => b.piece.outer.w * b.piece.outer.h - a.piece.outer.w * a.piece.outer.h);

  const totalArea = Math.max(pieces.reduce((sum, piece) => sum + piece.outer.w * piece.outer.h, 0), 1);

  const positions: Pos[] = pieces.map(() => ({ x: 0, y: 0 }));
  const placed: Box[] = [];
  let bounds: Box | null = null;

  for (const { piece, index } of order) {
    const { w, h } = piece.outer;
    if (!bounds) {
      bounds = { x: 0, y: 0, w, h };
      placed.push(bounds);
      continue;
    }

    const current: Box = bounds;
    const area = current.w * current.h;
    const diagonal = Math.max(Math.sqrt(current.w * current.w + current.h * current.h), 1);
    const centerX = current.x + current.w / 2;
    const centerY = current.y + current.h / 2;

    // Fallback that is always free: straight to the right of everything placed.
    let best: Pos = { x: current.x + current.w + gap, y: current.y };
    let bestScore = Infinity;

    for (const anchor of placed) {
      for (const spot of candidatesAround(anchor, w, h, gap)) {
        const box: Box = { x: spot.x, y: spot.y, w, h };
        if (!placed.every((other) => keepsGap(box, other, gap))) continue;
        const grown = union(current, box);
        const growth = (grown.w * grown.h - area) / totalArea;
        const dx = spot.x + w / 2 - centerX;
        const dy = spot.y + h / 2 - centerY;
        const distance = Math.sqrt(dx * dx + dy * dy) / diagonal;
        const aspectError = Math.abs(grown.w / Math.max(grown.h, 1) - target) / target;
        const score = growth + 0.3 * distance + 0.5 * aspectError;
        // Strict `<`: a tie goes to the earliest candidate.
        if (score < bestScore) {
          bestScore = score;
          best = spot;
        }
      }
    }

    const box: Box = { x: best.x, y: best.y, w, h };
    placed.push(box);
    bounds = union(current, box);
    positions[index] = best;
  }

  return positions;
}

/**
 * Fixed slots: each piece keeps its slot's centre, whatever its size. A piece
 * larger than its slot is left to overlap its neighbours (validation reports
 * it) rather than pushing them. Pieces beyond the slots line up in a row under
 * the block so that none is lost.
 */
function layoutPreset(pieces: readonly Piece[], slots: readonly PresetSlot[], gap: number): Pos[] {
  const ordered = [...slots].sort((a, b) => a.slot - b.slot);
  const positions: Pos[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const extras: Piece[] = [];
  for (const [index, piece] of pieces.entries()) {
    const slot = ordered[index];
    if (!slot) {
      extras.push(piece);
      continue;
    }
    const x = Math.round(slot.xMm + slot.outer.w / 2 - piece.outer.w / 2);
    const y = Math.round(slot.yMm + slot.outer.h / 2 - piece.outer.h / 2);
    positions.push({ x, y });
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x + piece.outer.w);
    maxY = Math.max(maxY, y + piece.outer.h);
  }

  if (extras.length > 0) {
    const row = layoutRow(extras, gap, "top");
    const rowW = extras.reduce((sum, piece) => sum + piece.outer.w, 0) + gap * (extras.length - 1);
    const left = Number.isFinite(minX) ? Math.round((minX + maxX) / 2 - rowW / 2) : 0;
    const top = Number.isFinite(maxY) ? maxY + gap : 0;
    for (const pos of row) positions.push({ x: left + pos.x, y: top + pos.y });
  }
  return positions;
}

// ---- Public API ----

/**
 * Lays pieces out with a template object (one of `LAYOUT_TEMPLATES` or a
 * curator's). The result is in group-local coordinates: whole millimetres,
 * bounding box at (0, 0), items in the order of `pieces` with `slot` = index.
 *
 * `opts.gapMm` is ignored by `preset` templates, whose spacing is authored.
 * A piece count outside `template.pieceCount` still lays out (rows get longer,
 * grids gain rows); check `templateAcceptsCount()` to refuse it instead.
 */
export function layoutWithTemplate(template: LayoutTemplate, pieces: readonly Piece[], opts: { gapMm: number }): LayoutGroup {
  if (pieces.length === 0) return { widthMm: 0, heightMm: 0, items: [] };
  const gap = cleanGap(opts.gapMm);

  let positions: Pos[];
  switch (template.generator) {
    case "row":
      positions = layoutRow(pieces, gap, template.params.align);
      break;
    case "grid":
      positions = layoutGrid(pieces, gap, template.params.cols);
      break;
    case "column":
      positions = layoutColumn(pieces, gap);
      break;
    case "salon":
      positions = layoutSalon(pieces, gap, template.params.targetAspect);
      break;
    case "preset":
      positions = layoutPreset(pieces, template.slots, cleanGap(template.defaultGapMm));
      break;
  }

  const raw: Placed[] = pieces.map((piece, index) => {
    const pos = positions[index] ?? { x: 0, y: 0 };
    return { id: piece.id, xMm: pos.x, yMm: pos.y, outer: { w: piece.outer.w, h: piece.outer.h }, slot: index };
  });
  // The group is its pieces' tight bounding box (04 §2), so shift it to the origin.
  const bounds = boundingBox(raw);
  if (!bounds) return { widthMm: 0, heightMm: 0, items: [] };
  return { widthMm: bounds.widthMm, heightMm: bounds.heightMm, items: translate(raw, -bounds.xMm, -bounds.yMm) };
}

/**
 * Lays pieces out with one of the ten built-in templates.
 * @throws RangeError for an unknown template id (including `free`, which has no generator).
 */
export function generateLayout(templateId: string, pieces: readonly Piece[], opts: { gapMm: number }): LayoutGroup {
  const template = getTemplate(templateId);
  if (!template) throw new RangeError(`Unknown layout template: ${templateId}`);
  return layoutWithTemplate(template, pieces, opts);
}

function anchorAxis(ideal: number, size: number, wallSize: number): number {
  const margin = WALL_LIMITS.edgeMarginMm;
  // Room for the margin on both sides: stay as close to the ideal spot as the margins allow.
  if (size + 2 * margin <= wallSize) return Math.min(Math.max(Math.round(ideal), margin), wallSize - margin - size);
  // No room: centre on the wall. A group that still fits stays inside; a larger one overflows evenly.
  return Math.round((wallSize - size) / 2);
}

/**
 * Where a group's top-left corner goes on the wall (04 §6 "Anchoring").
 * Horizontal: centred on the furniture, or on the wall without furniture.
 * Vertical: bottom `clearanceMm` above the furniture, or centre at eye level.
 * The group is kept 50 mm inside the wall's edges when it can be.
 */
export function anchorOffset(group: { widthMm: number; heightMm: number }, wall: WallSpec): { dxMm: number; dyMm: number } {
  const { furniture } = wall;
  const centerX = furniture ? furniture.centerXMm : wall.widthMm / 2;
  const idealX = centerX - group.widthMm / 2;
  const idealY = furniture
    ? wall.heightMm - furniture.heightMm - wall.clearanceMm - group.heightMm
    : wall.heightMm - wall.eyeLevelMm - group.heightMm / 2;
  return {
    dxMm: anchorAxis(idealX, group.widthMm, wall.widthMm),
    dyMm: anchorAxis(idealY, group.heightMm, wall.heightMm),
  };
}

/**
 * Moves a group from its own coordinates onto the wall. A group larger than
 * the wall stays centred; `validateDesign` then reports GROUP_LARGER_THAN_WALL.
 */
export function anchorGroup(group: LayoutGroup, wall: WallSpec): Placed[] {
  const { dxMm, dyMm } = anchorOffset(group, wall);
  return translate(group.items, dxMm, dyMm);
}

/**
 * Re-anchors whatever is on the wall as one group, keeping the pieces'
 * positions relative to each other. `axis` limits it to one direction.
 */
export function recenter(items: Placed[], wall: WallSpec, opts: { axis?: "both" | "x" | "y" } = {}): Placed[] {
  const bounds = boundingBox(items);
  if (!bounds) return items;
  const axis = opts.axis ?? "both";
  const target = anchorOffset(bounds, wall);
  const dxMm = axis === "y" ? 0 : target.dxMm - bounds.xMm;
  const dyMm = axis === "x" ? 0 : target.dyMm - bounds.yMm;
  return dxMm === 0 && dyMm === 0 ? items : translate(items, dxMm, dyMm);
}

/** Not in the blueprint: on a bare wall, a group under 30% of the wall's width reads as lost. */
const BARE_WALL_MIN_BPS = 3000;

export interface SizingGuidance {
  /** What the group is measured against: the furniture when there is some, otherwise the wall. */
  reference: "furniture" | "wall";
  referenceWidthMm: number;
  groupWidthMm: number;
  /** Group width as a share of the reference width, in basis points (6818 = 68.18%). */
  ratioBps: number;
  verdict: "good" | "too-small" | "too-large";
}

/**
 * Sizing guidance (04 §6). With furniture, a group between 55% and 80% of the
 * furniture's width looks right. Without furniture the blueprint gives no
 * range: the group is too large when the wall is narrower than `minWallWidth`,
 * and too small under 30% of the wall's width.
 */
export function sizingGuidance(group: { widthMm: number }, wall: WallSpec): SizingGuidance {
  const { furniture } = wall;
  const referenceWidthMm = furniture ? furniture.widthMm : wall.widthMm;
  const ratioBps = referenceWidthMm > 0 ? Math.round((group.widthMm * 10000) / referenceWidthMm) : 0;

  let verdict: SizingGuidance["verdict"] = "good";
  if (furniture) {
    if (ratioBps < WALL_LIMITS.furnitureFitMinBps) verdict = "too-small";
    else if (ratioBps > WALL_LIMITS.furnitureFitMaxBps) verdict = "too-large";
  } else if (minWallWidth(group) > wall.widthMm) verdict = "too-large";
  else if (ratioBps < BARE_WALL_MIN_BPS) verdict = "too-small";

  return { reference: furniture ? "furniture" : "wall", referenceWidthMm, groupWidthMm: group.widthMm, ratioBps, verdict };
}

export interface SuggestFitOptions {
  gapMm: number;
  /** The tightest gap to try. Default 20 mm: anything closer raises TIGHT_GAP. */
  minGapMm?: number;
  /**
   * The same piece one size smaller, or null when it has no smaller size.
   * The engine cannot know this (sizes are products), so the caller supplies it
   * from `resolveConfiguration()`. Without it, sizes are never changed.
   */
  smaller?: (piece: Piece) => Piece | null;
}

export interface FitSuggestion {
  /** The returned arrangement is no larger than the wall and has no overlaps. */
  fits: boolean;
  /** What had to change, from least to most disruptive. `none`: nothing tried fits. */
  strategy: "as-is" | "tighter-gap" | "smaller-sizes" | "fewer-pieces" | "none";
  /** The gap of the returned arrangement. */
  gapMm: number;
  /** The pieces of the returned arrangement, in slot order (resized or fewer when it took that). */
  pieces: Piece[];
  resizedIds: string[];
  removedIds: string[];
  group: LayoutGroup;
  /** The group anchored on the wall. */
  items: Placed[];
  guidance: SizingGuidance;
}

/** Guards against a `smaller` callback that never bottoms out. */
const MAX_SIZE_STEPS = 8;

function groupFits(group: LayoutGroup, wall: WallSpec): boolean {
  if (group.widthMm > wall.widthMm || group.heightMm > wall.heightMm) return false;
  return !group.items.some((a, i) => group.items.some((b, j) => j > i && rectsOverlap(a, b)));
}

/**
 * "Make it fit" (04 §6): the same template, changed as little as possible
 * until the group is no larger than the wall. In order of preference: fewest
 * pieces removed, then fewest size steps down, then the widest gap. Pieces are
 * removed from the end of the slot order, never below the template's minimum.
 *
 * Trying a tighter gap first is an addition to the blueprint (which only names
 * smaller sizes and fewer pieces): it changes nothing the customer buys.
 * When nothing fits, the original arrangement comes back with `fits: false`.
 *
 * @throws RangeError for an unknown template id.
 */
export function suggestFit(pieces: readonly Piece[], templateId: string, wall: WallSpec, opts: SuggestFitOptions): FitSuggestion {
  const template = getTemplate(templateId);
  if (!template) throw new RangeError(`Unknown layout template: ${templateId}`);

  const requestedGap = template.adjustableGap ? cleanGap(opts.gapMm) : cleanGap(template.defaultGapMm);
  const minGap = Math.min(requestedGap, cleanGap(opts.minGapMm ?? WALL_LIMITS.tightGapMm));
  // Widest first, in grid steps, always ending on the minimum.
  const gaps: number[] = [];
  if (template.adjustableGap) {
    for (let gap = requestedGap; gap > minGap; gap -= WALL_LIMITS.snapMm) gaps.push(gap);
  }
  gaps.push(template.adjustableGap ? minGap : requestedGap);

  // Size levels: level 0 is as given, each next level takes every piece one size down.
  const levels: Piece[][] = [[...pieces]];
  const smaller = opts.smaller;
  if (smaller) {
    for (let step = 0; step < MAX_SIZE_STEPS; step++) {
      const previous = levels[levels.length - 1] ?? [];
      let changed = false;
      const next = previous.map((piece) => {
        const candidate = smaller(piece);
        if (!candidate || (candidate.outer.w === piece.outer.w && candidate.outer.h === piece.outer.h)) return piece;
        changed = true;
        return { id: piece.id, outer: candidate.outer };
      });
      if (!changed) break;
      levels.push(next);
    }
  }

  const build = (
    used: Piece[],
    gapMm: number,
    group: LayoutGroup,
    fits: boolean,
    strategy: FitSuggestion["strategy"],
  ): FitSuggestion => ({
    fits,
    strategy,
    gapMm,
    pieces: used,
    resizedIds: used
      .filter((piece, index) => {
        const original = pieces[index];
        return !!original && (original.outer.w !== piece.outer.w || original.outer.h !== piece.outer.h);
      })
      .map((piece) => piece.id),
    removedIds: pieces.slice(used.length).map((piece) => piece.id),
    group,
    items: anchorGroup(group, wall),
    guidance: sizingGuidance(group, wall),
  });

  const minCount = Math.min(pieces.length, Math.max(1, template.pieceCount.min));
  for (let count = pieces.length; count >= minCount; count--) {
    for (const [levelIndex, level] of levels.entries()) {
      const used = level.slice(0, count);
      for (const gap of gaps) {
        const group = layoutWithTemplate(template, used, { gapMm: gap });
        if (!groupFits(group, wall)) continue;
        const strategy =
          count < pieces.length ? "fewer-pieces" : levelIndex > 0 ? "smaller-sizes" : gap !== requestedGap ? "tighter-gap" : "as-is";
        return build(used, gap, group, true, strategy);
      }
    }
  }

  const original = [...pieces];
  return build(original, requestedGap, layoutWithTemplate(template, original, { gapMm: requestedGap }), false, "none");
}
