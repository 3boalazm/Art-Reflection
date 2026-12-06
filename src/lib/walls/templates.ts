/**
 * The ten layout templates of 04 §5 (Step 2). They seed the `layout-templates`
 * collection (06 §5); curators may later rename them or add presets, which is
 * why `layoutWithTemplate()` takes a template object and not only an id.
 *
 * Names are the blueprint's (the Arabic ones are drafts for the copywriter).
 * The blueprint gives "Best for" in English only, so its Arabic is a draft too.
 */
import type { Bilingual, Rect } from "@/lib/types";

import { WALL_LIMITS, type Orientation } from "./types";

export type GeneratorKind = "row" | "grid" | "column" | "salon" | "preset";

/** The piece a slot starts with. `size` is a print-size code; the outer size comes from `resolveConfiguration()`. */
export interface TemplateSlot {
  slot: number;
  size: string;
  orientation: Orientation;
  /** True where the blueprint says "mounted". */
  mounted: boolean;
}

/** A fixed slot of a `preset` template: where it sits and the outer size it was authored for. */
export interface PresetSlot extends TemplateSlot {
  xMm: number;
  yMm: number;
  outer: Rect;
}

interface TemplateBase<Slot extends TemplateSlot = TemplateSlot> {
  id: string;
  name: Bilingual;
  pieceCount: { min: number; max: number };
  bestFor: Bilingual;
  defaultGapMm: number;
  /** Default pieces, in slot order. */
  slots: Slot[];
  /** False for presets: their spacing is authored, so the spacing control is disabled. */
  adjustableGap: boolean;
}

export type LayoutTemplate =
  | (TemplateBase & { generator: "row"; params: { align: "center" | "top" | "bottom" } })
  | (TemplateBase & { generator: "grid"; params: { rows: number; cols: number } })
  | (TemplateBase & { generator: "column"; params: Record<string, never> })
  | (TemplateBase & { generator: "salon"; params: { targetAspect: number } })
  // A preset's slots also say where each one sits.
  | (TemplateBase<PresetSlot> & { generator: "preset"; params: Record<string, never> });

/** `layout.template` of a design the customer arranged by hand (04 §2). Not a generator. */
export const FREE_TEMPLATE_ID = "free";

const GAP = WALL_LIMITS.defaultGapMm;

function slots(...groups: [count: number, size: string, orientation: Orientation, mounted?: boolean][]): TemplateSlot[] {
  const out: TemplateSlot[] = [];
  for (const [count, size, orientation, mounted = false] of groups) {
    for (let i = 0; i < count; i++) out.push({ slot: out.length, size, orientation, mounted });
  }
  return out;
}

/*
 * The Eclectic, authored at the 60 mm default gap for framed, unmounted seed
 * sizes (06 §10: A2 460 × 634, A3 landscape 460 × 337, A4 250 × 337). An A2 in
 * the middle with a staggered pair on each side; the block is 1500 × 734 mm.
 *
 *   ┌──────────┐              ┌─────┐
 *   │ 1  A3 L  │  ┌────────┐  │4 A4 │
 *   └──────────┘  │        │  └─────┘
 *        ┌─────┐  │ 0  A2  │  ┌──────────┐
 *        │3 A4 │  │        │  │ 2  A3 L  │
 *        └─────┘  └────────┘  └──────────┘
 */
const ECLECTIC_SLOTS: PresetSlot[] = [
  { slot: 0, size: "A2", orientation: "portrait", mounted: false, xMm: 520, yMm: 50, outer: { w: 460, h: 634 } },
  { slot: 1, size: "A3", orientation: "landscape", mounted: false, xMm: 0, yMm: 0, outer: { w: 460, h: 337 } },
  { slot: 2, size: "A3", orientation: "landscape", mounted: false, xMm: 1040, yMm: 397, outer: { w: 460, h: 337 } },
  { slot: 3, size: "A4", orientation: "portrait", mounted: false, xMm: 210, yMm: 397, outer: { w: 250, h: 337 } },
  { slot: 4, size: "A4", orientation: "portrait", mounted: false, xMm: 1040, yMm: 0, outer: { w: 250, h: 337 } },
];

export const LAYOUT_TEMPLATES: LayoutTemplate[] = [
  {
    id: "solo",
    name: { en: "The Statement", ar: "القطعة الواحدة" },
    generator: "row",
    params: { align: "center" },
    pieceCount: { min: 1, max: 1 },
    bestFor: { en: "Above a sofa, bed or console", ar: "فوق الكنبة أو السرير أو الكونسول" },
    defaultGapMm: GAP,
    slots: slots([1, "A2", "portrait", true]),
    adjustableGap: true,
  },
  {
    id: "duo",
    name: { en: "The Pair", ar: "الثنائي" },
    generator: "row",
    params: { align: "center" },
    pieceCount: { min: 2, max: 2 },
    bestFor: { en: "Above a bed or sideboard", ar: "فوق السرير أو البوفيه" },
    defaultGapMm: GAP,
    slots: slots([2, "A3", "portrait"]),
    adjustableGap: true,
  },
  {
    id: "trio",
    name: { en: "The Trio", ar: "الثلاثي" },
    generator: "row",
    params: { align: "center" },
    pieceCount: { min: 3, max: 3 },
    bestFor: { en: "Above a sofa of 180 cm or more", ar: "فوق كنبة بعرض 180 سم أو أكثر" },
    defaultGapMm: GAP,
    slots: slots([3, "A3", "portrait", true]),
    adjustableGap: true,
  },
  {
    id: "center-line",
    name: { en: "Center Line", ar: "على خط واحد" },
    generator: "row",
    params: { align: "center" },
    pieceCount: { min: 3, max: 6 },
    bestFor: { en: "Long walls, mixed sizes", ar: "الحوائط الطويلة والمقاسات المتنوعة" },
    defaultGapMm: GAP,
    // The blueprint lists "A2 + 2 × A3 + 2 × A4" without an order: largest in the middle, stepping down outwards.
    slots: slots([1, "A4", "portrait"], [1, "A3", "portrait"], [1, "A2", "portrait"], [1, "A3", "portrait"], [1, "A4", "portrait"]),
    adjustableGap: true,
  },
  {
    id: "grid-2x2",
    name: { en: "The Grid 2×2", ar: "الشبكة 2×2" },
    generator: "grid",
    params: { rows: 2, cols: 2 },
    pieceCount: { min: 4, max: 4 },
    bestFor: { en: "Dining room, office", ar: "غرفة الطعام والمكتب" },
    defaultGapMm: GAP,
    slots: slots([4, "A3", "portrait"]),
    adjustableGap: true,
  },
  {
    id: "grid-2x3",
    name: { en: "The Grid 2×3", ar: "الشبكة 2×3" },
    generator: "grid",
    // Read as rows × cols, the order of the generator's params: two rows of three.
    params: { rows: 2, cols: 3 },
    pieceCount: { min: 6, max: 6 },
    bestFor: { en: "Office, hallway", ar: "المكتب والممر" },
    defaultGapMm: GAP,
    slots: slots([6, "A4", "portrait"]),
    adjustableGap: true,
  },
  {
    id: "grid-3x3",
    name: { en: "The Grid 3×3", ar: "الشبكة 3×3" },
    generator: "grid",
    params: { rows: 3, cols: 3 },
    pieceCount: { min: 9, max: 9 },
    bestFor: { en: "Statement wall", ar: "حائط رئيسي لافت" },
    defaultGapMm: GAP,
    slots: slots([9, "A4", "portrait"]),
    adjustableGap: true,
  },
  {
    id: "ladder",
    name: { en: "The Column", ar: "العمودي" },
    generator: "column",
    params: {},
    pieceCount: { min: 2, max: 3 },
    bestFor: { en: "Narrow walls, beside doors, stairs", ar: "الحوائط الضيقة وبجوار الأبواب والسلالم" },
    defaultGapMm: GAP,
    slots: slots([2, "A3", "landscape"]),
    adjustableGap: true,
  },
  {
    id: "eclectic-5",
    name: { en: "The Eclectic", ar: "التكوين الحر" },
    generator: "preset",
    params: {},
    pieceCount: { min: 5, max: 5 },
    bestFor: { en: "Living rooms, creative spaces", ar: "غرف المعيشة والمساحات الإبداعية" },
    defaultGapMm: GAP,
    slots: ECLECTIC_SLOTS,
    adjustableGap: false,
  },
  {
    id: "salon-7",
    name: { en: "The Salon", ar: "حائط المعرض" },
    generator: "salon",
    params: { targetAspect: 1.5 },
    pieceCount: { min: 7, max: 7 },
    bestFor: { en: "Large statement walls", ar: "الحوائط الكبيرة اللافتة" },
    defaultGapMm: GAP,
    // "A2, 2 × A3, 4 × A4, mixed orientations": the blueprint leaves the mix open; this one alternates.
    slots: slots(
      [1, "A2", "portrait"],
      [1, "A3", "landscape"],
      [1, "A3", "portrait"],
      [1, "A4", "portrait"],
      [1, "A4", "landscape"],
      [1, "A4", "portrait"],
      [1, "A4", "landscape"],
    ),
    adjustableGap: true,
  },
];

export function getTemplate(id: string): LayoutTemplate | undefined {
  return LAYOUT_TEMPLATES.find((template) => template.id === id);
}

/** Whether a template takes this many pieces (a trio takes 3, a center line 3–6). */
export function templateAcceptsCount(template: Pick<LayoutTemplate, "pieceCount">, count: number): boolean {
  return count >= template.pieceCount.min && count <= template.pieceCount.max;
}
