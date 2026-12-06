import { frameArtwork, type Framing } from "@/lib/catalog/framing";
import { toArtworkRef } from "@/lib/catalog/refs";
import type { Artwork } from "@/lib/catalog/types";
import { listConfigurations, normalizeConfig } from "@/lib/pricing/resolve";
import type { Config, PartialConfig, PricedConfiguration, ReferenceData } from "@/lib/pricing/types";
import type { StudioEnv } from "@/lib/walls/studio-state";

/**
 * The catalog as the Studio reads it in the browser. Every size and price
 * still comes from `src/lib/pricing` (through `frameArtwork` and
 * `listConfigurations`); this only remembers the answers, because a drag asks
 * for the same piece's size on every pointer move. The prices are for display:
 * the server prices the wall again when it reaches the cart (D16).
 */
export interface StudioCatalog {
  artworks: Artwork[];
  reference: ReferenceData;
  artwork(slug: string): Artwork | undefined;
  /** The piece as drawn and priced in one configuration; null when it cannot be made. */
  framing(slug: string, config: Config): Framing | null;
  /** Every configuration the artwork is sold in. */
  configurations(slug: string): PricedConfiguration[];
  /** The closest sellable configuration to a partial choice. */
  normalize(slug: string, partial: PartialConfig, fallback: Config): Config | null;
  env: StudioEnv;
}

const sameFinish = (a: Config, b: Config) => a.frame === b.frame && a.mount === b.mount;

export function createStudioCatalog(artworks: Artwork[], reference: ReferenceData): StudioCatalog {
  const bySlug = new Map(artworks.map((artwork) => [artwork.slug, artwork]));
  const framings = new Map<string, Framing | null>();
  const configurations = new Map<string, PricedConfiguration[]>();

  function framing(slug: string, config: Config): Framing | null {
    const key = `${slug}|${config.size}|${config.frame ?? ""}|${config.mount ?? ""}`;
    const known = framings.get(key);
    if (known !== undefined) return known;
    const artwork = bySlug.get(slug);
    const made = artwork ? frameArtwork(artwork, config, reference) : null;
    framings.set(key, made);
    return made;
  }

  function configurationsOf(slug: string): PricedConfiguration[] {
    const known = configurations.get(slug);
    if (known) return known;
    const artwork = bySlug.get(slug);
    const listed = artwork ? listConfigurations(toArtworkRef(artwork), reference) : [];
    configurations.set(slug, listed);
    return listed;
  }

  function normalize(slug: string, partial: PartialConfig, fallback: Config): Config | null {
    const artwork = bySlug.get(slug);
    if (!artwork) return null;
    const config = normalizeConfig(toArtworkRef(artwork), partial, fallback, reference);
    return framing(slug, config) ? config : null;
  }

  const env: StudioEnv = {
    outerOf: (slug, config) => framing(slug, config)?.resolved.outer ?? null,
    smallerConfig(slug, config) {
      // Largest first, so the next entry after the current size is one step down.
      const sameFinishSizes = configurationsOf(slug)
        .filter((entry) => sameFinish(entry.config, config))
        .sort((a, b) => b.resolved.outer.w * b.resolved.outer.h - a.resolved.outer.w * a.resolved.outer.h);
      const index = sameFinishSizes.findIndex((entry) => entry.config.size === config.size);
      return index === -1 ? null : (sameFinishSizes[index + 1]?.config ?? null);
    },
    defaultConfig(slug) {
      const artwork = bySlug.get(slug);
      return artwork ? normalize(slug, {}, artwork.defaultConfig) : null;
    },
  };

  return {
    artworks,
    reference,
    artwork: (slug) => bySlug.get(slug),
    framing,
    configurations: configurationsOf,
    normalize,
    env,
  };
}
