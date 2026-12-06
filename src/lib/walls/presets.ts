/**
 * Starting points for Step 1 "Wall" (04 §5): room presets and wall colours.
 * Wall colours are content colours (05 "Content colors"), not brand tokens,
 * which is why raw hex values live here. The blueprint gives the English names
 * only; the Arabic ones are drafts for the copywriter.
 */
import type { Bilingual } from "@/lib/types";

import { WALL_LIMITS, type FurnitureType, type WallSpec } from "./types";

export interface PresetFurniture {
  type: FurnitureType;
  widthMm: number;
  heightMm: number;
}

export interface RoomPreset {
  id: string;
  name: Bilingual;
  wall: { widthMm: number; heightMm: number };
  /** Furniture the preset starts with. */
  furniture?: PresetFurniture;
  /** Furniture the preset offers but does not start with (the hallway's console). */
  optionalFurniture?: PresetFurniture;
}

export const ROOM_PRESETS: RoomPreset[] = [
  {
    id: "living-room",
    name: { en: "Living room", ar: "الصالة" },
    wall: { widthMm: 4000, heightMm: 2800 },
    furniture: { type: "sofa", widthMm: 2200, heightMm: 850 },
  },
  {
    id: "bedroom",
    name: { en: "Bedroom", ar: "غرفة النوم" },
    wall: { widthMm: 3600, heightMm: 2700 },
    // "Bed headboard": the height is the headboard's.
    furniture: { type: "bed", widthMm: 1800, heightMm: 1100 },
  },
  {
    id: "home-office",
    name: { en: "Home office", ar: "المكتب المنزلي" },
    wall: { widthMm: 3000, heightMm: 2700 },
    furniture: { type: "desk", widthMm: 1400, heightMm: 750 },
  },
  {
    id: "dining-room",
    name: { en: "Dining room", ar: "غرفة الطعام" },
    wall: { widthMm: 3600, heightMm: 2700 },
    furniture: { type: "sideboard", widthMm: 1800, heightMm: 800 },
  },
  {
    id: "hallway",
    name: { en: "Hallway", ar: "الممر" },
    wall: { widthMm: 2500, heightMm: 2700 },
    optionalFurniture: { type: "console", widthMm: 1000, heightMm: 800 },
  },
];

export interface WallColor {
  id: string;
  name: Bilingual;
  hex: string;
}

export const WALL_COLORS: WallColor[] = [
  { id: "white", name: { en: "White", ar: "أبيض" }, hex: "#F5F5F2" },
  { id: "warm-white", name: { en: "Warm white", ar: "أبيض دافئ" }, hex: "#F1ECE3" },
  { id: "greige", name: { en: "Greige", ar: "رمادي بيج" }, hex: "#D8D2C6" },
  { id: "sage", name: { en: "Sage", ar: "أخضر مريمي" }, hex: "#B9C0AB" },
  { id: "clay", name: { en: "Clay", ar: "طيني" }, hex: "#C8A894" },
  { id: "charcoal", name: { en: "Charcoal", ar: "فحمي" }, hex: "#3B3B39" },
];

/** The first preset colour (white) is the colour a new wall starts with. */
export const DEFAULT_WALL_COLOR_HEX = "#F5F5F2";

export function getRoomPreset(id: string): RoomPreset | undefined {
  return ROOM_PRESETS.find((preset) => preset.id === id);
}

/** A wall with the blueprint's defaults (eye level 1450 mm, clearance 200 mm, white) and no furniture. */
export function createWall(size: { widthMm: number; heightMm: number }, colorHex: string = DEFAULT_WALL_COLOR_HEX): WallSpec {
  return {
    widthMm: size.widthMm,
    heightMm: size.heightMm,
    colorHex,
    eyeLevelMm: WALL_LIMITS.defaultEyeLevelMm,
    clearanceMm: WALL_LIMITS.defaultClearanceMm,
  };
}

/**
 * The wall a room preset starts with: its furniture centred on the wall (04 §5).
 * `withOptionalFurniture` adds furniture a preset only offers (the hallway's console).
 * Returns null for an unknown preset id.
 */
export function wallFromPreset(presetId: string, opts: { colorHex?: string; withOptionalFurniture?: boolean } = {}): WallSpec | null {
  const preset = getRoomPreset(presetId);
  if (!preset) return null;
  const wall = createWall(preset.wall, opts.colorHex);
  const furniture = preset.furniture ?? (opts.withOptionalFurniture ? preset.optionalFurniture : undefined);
  return furniture ? { ...wall, furniture: { ...furniture, centerXMm: Math.round(preset.wall.widthMm / 2) } } : wall;
}

/** Clamps a custom wall size to the allowed range, in whole centimetres (04 §5 "Custom size"). */
export function clampWallSize(size: { widthMm: number; heightMm: number }): { widthMm: number; heightMm: number } {
  const fit = (value: number, min: number, max: number) => {
    const step = WALL_LIMITS.sizeStepMm;
    const rounded = Number.isFinite(value) ? Math.round(value / step) * step : min;
    return Math.min(Math.max(rounded, min), max);
  };
  return {
    widthMm: fit(size.widthMm, WALL_LIMITS.minWidthMm, WALL_LIMITS.maxWidthMm),
    heightMm: fit(size.heightMm, WALL_LIMITS.minHeightMm, WALL_LIMITS.maxHeightMm),
  };
}
