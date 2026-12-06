import type { Framing } from "@/lib/catalog/framing";
import type { ArtworkImage } from "@/lib/catalog/types";
import type { Config } from "@/lib/pricing/types";
import type { Rect } from "@/lib/types";
import type { IssueSeverity } from "@/lib/walls/types";

/** One piece on the wall with everything a panel shows about it, in the reader's language. */
export interface PieceView {
  id: string;
  artworkSlug: string;
  title: string;
  alt: string;
  image: ArtworkImage;
  framing: Framing;
  config: Config;
  xMm: number;
  yMm: number;
  outer: Rect;
  /** "A3 · Oak frame · White mount". */
  summary: string;
  /** The finished size, "46 × 63.4 cm". */
  sizeText: string;
  priceText: string;
  /** The worst issue this piece is part of. */
  flag: IssueSeverity | null;
}

export type StudioTab = "wall" | "art" | "arrange" | "piece" | "summary";

/** The tabs that are tools at every width. The other two become a fixed column from `lg` up. */
export const TOOL_TABS = ["wall", "art", "arrange"] as const satisfies readonly StudioTab[];
export const ALL_TABS = [...TOOL_TABS, "piece", "summary"] as const satisfies readonly StudioTab[];
export type ToolTab = (typeof TOOL_TABS)[number];

export function isToolTab(tab: StudioTab): tab is ToolTab {
  return (TOOL_TABS as readonly StudioTab[]).includes(tab);
}
