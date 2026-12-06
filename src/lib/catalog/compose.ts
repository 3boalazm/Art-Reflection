import type { Rect } from "@/lib/types";
import { generateLayout, getTemplate } from "@/lib/walls";

import { frameArtwork, type Framing } from "./framing";
import type { ListedArtwork } from "./types";
import type { ReferenceData } from "@/lib/pricing/types";

/**
 * A group of real works arranged by the Wall Studio's own layout engine,
 * for the pages that show a composed wall (home, collections). Nothing is
 * positioned by hand: sizes come from `resolveConfiguration()` and places
 * from `generateLayout()`, so what these pages show is what the Studio makes.
 */
export interface ComposedPiece {
  artwork: ListedArtwork;
  framing: Framing;
  xMm: number;
  yMm: number;
  outer: Rect;
}

export interface ComposedWall {
  widthMm: number;
  heightMm: number;
  pieces: ComposedPiece[];
}

/**
 * Fills a template's slots with the first works (in the order given) whose
 * orientation fits each slot, framed in each work's own default frame at the
 * slot's size. Returns null when the catalog can't fill the template.
 */
export function composeWall(
  templateId: string,
  works: readonly ListedArtwork[],
  ref: ReferenceData,
  options: { gapMm?: number; exclude?: ReadonlySet<string> } = {},
): ComposedWall | null {
  const template = getTemplate(templateId);
  if (!template) {
    return null;
  }
  const used = new Set(options.exclude ?? []);
  const fallbackMount = ref.mounts.find((mount) => mount.active)?.code ?? null;
  const fallbackFrame = ref.frames.find((frame) => frame.active)?.code ?? null;

  const chosen: { artwork: ListedArtwork; framing: Framing }[] = [];
  for (const slot of template.slots) {
    let filled = false;
    for (const artwork of works) {
      if (used.has(artwork.slug) || artwork.orientation !== slot.orientation) {
        continue;
      }
      const frame = artwork.defaultConfig.frame ?? fallbackFrame;
      const mount = slot.mounted ? (artwork.defaultConfig.mount ?? fallbackMount) : null;
      const framing = frameArtwork(artwork, { size: slot.size, frame, mount }, ref);
      if (!framing) {
        continue;
      }
      used.add(artwork.slug);
      chosen.push({ artwork, framing });
      filled = true;
      break;
    }
    if (!filled) {
      return null;
    }
  }

  const group = generateLayout(
    templateId,
    chosen.map((entry, index) => ({ id: String(index), outer: entry.framing.resolved.outer })),
    { gapMm: options.gapMm ?? template.defaultGapMm },
  );

  return {
    widthMm: group.widthMm,
    heightMm: group.heightMm,
    pieces: group.items.map((item) => {
      const entry = chosen[Number(item.id)]!;
      return { ...entry, xMm: item.xMm, yMm: item.yMm, outer: item.outer };
    }),
  };
}
