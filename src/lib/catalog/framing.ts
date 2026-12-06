import { priceConfiguration, resolveConfiguration } from "@/lib/pricing/resolve";
import type { Config, ReferenceData, ResolvedConfiguration } from "@/lib/pricing/types";
import type { Bilingual } from "@/lib/types";

import { toArtworkRef } from "./refs";
import type { Artwork } from "./types";

/**
 * Everything a render needs to draw one artwork in one configuration: the
 * resolved geometry (always from `resolveConfiguration()`, never by hand),
 * the frame and mount colours, and the unit price.
 */
export interface Framing {
  config: Config;
  resolved: ResolvedConfiguration;
  frameHex: string | null;
  frameName: Bilingual | null;
  mountHex: string | null;
  mountName: Bilingual | null;
  unitPriceMinor: number;
}

export function frameArtwork(artwork: Artwork, config: Config, ref: ReferenceData): Framing | null {
  const artworkRef = toArtworkRef(artwork);
  const resolved = resolveConfiguration(artworkRef, config, ref);
  if (!resolved.ok) {
    return null;
  }
  const priced = priceConfiguration(artworkRef, config, ref);
  if (!priced.ok) {
    return null;
  }
  const frame = config.frame ? (ref.frames.find((item) => item.code === config.frame) ?? null) : null;
  const mount = config.mount ? (ref.mounts.find((item) => item.code === config.mount) ?? null) : null;
  return {
    config,
    resolved: resolved.value,
    frameHex: frame?.swatchHex ?? null,
    frameName: frame?.name ?? null,
    mountHex: mount?.hex ?? null,
    mountName: mount?.name ?? null,
    unitPriceMinor: priced.unitPriceMinor,
  };
}

/** The artwork in the configuration its cards show. */
export function defaultFraming(artwork: Artwork, ref: ReferenceData): Framing | null {
  return frameArtwork(artwork, artwork.defaultConfig, ref);
}
