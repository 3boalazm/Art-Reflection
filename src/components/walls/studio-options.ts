import { formatDimensions } from "@/lib/format";
import type { Config } from "@/lib/pricing/types";
import type { AppLocale } from "@/lib/types";

import type { StudioCatalog } from "./studio-catalog";

/** One choice in the piece editor, with the configuration choosing it leads to. */
export interface PieceOption {
  /** The size, frame or mount code. Null is "no frame" or "no mount". */
  code: string | null;
  name: string;
  /** The frame or mount colour (content data). Null for sizes and for "none". */
  hex: string | null;
  /** Shown under a size: its finished dimensions. */
  detail: string | null;
  config: Config;
}

export interface PieceOptions {
  sizes: PieceOption[];
  frames: PieceOption[];
  /** Empty when the piece has no frame: a mount needs one. */
  mounts: PieceOption[];
}

/**
 * What a piece can be changed to, from `listConfigurations()`: only
 * combinations that resolve and have a price are offered. Changing one thing
 * keeps the other two when that combination exists and otherwise takes the
 * closest one that does (`normalizeConfig`).
 */
export function pieceOptions(
  catalog: StudioCatalog,
  artworkSlug: string,
  current: Config,
  locale: AppLocale,
  labels: { noFrame: string; noMount: string },
): PieceOptions {
  const sellable = catalog.configurations(artworkSlug);
  const exists = (test: (config: Config) => boolean) => sellable.some((entry) => test(entry.config));

  const sizes: PieceOption[] = [];
  for (const size of new Set(sellable.map((entry) => entry.config.size))) {
    const config = catalog.normalize(artworkSlug, { size, frame: current.frame, mount: current.mount }, current);
    const outer = config ? catalog.framing(artworkSlug, config)?.resolved.outer : undefined;
    if (!config || config.size !== size || !outer) continue;
    sizes.push({ code: size, name: size, hex: null, detail: formatDimensions(outer.w, outer.h, locale), config });
  }

  const frames: PieceOption[] = [];
  const frameChoices = [
    ...catalog.reference.frames
      .filter((frame) => frame.active)
      .sort((a, b) => a.order - b.order)
      .map((frame) => ({ code: frame.code as string | null, name: frame.name[locale], hex: frame.swatchHex as string | null })),
    { code: null, name: labels.noFrame, hex: null },
  ];
  for (const choice of frameChoices) {
    if (!exists((config) => config.size === current.size && config.frame === choice.code)) continue;
    const config = catalog.normalize(
      artworkSlug,
      { size: current.size, frame: choice.code, mount: choice.code === null ? null : current.mount },
      current,
    );
    if (!config || config.frame !== choice.code || config.size !== current.size) continue;
    frames.push({ ...choice, detail: null, config });
  }

  const mounts: PieceOption[] = [];
  if (current.frame !== null) {
    const mountChoices = [
      ...catalog.reference.mounts
        .filter((mount) => mount.active)
        .map((mount) => ({ code: mount.code as string | null, name: mount.name[locale], hex: mount.hex as string | null })),
      { code: null, name: labels.noMount, hex: null },
    ];
    for (const choice of mountChoices) {
      const config: Config = { size: current.size, frame: current.frame, mount: choice.code };
      if (!exists((entry) => entry.size === config.size && entry.frame === config.frame && entry.mount === config.mount)) continue;
      mounts.push({ ...choice, detail: null, config });
    }
  }

  return { sizes, frames, mounts };
}
