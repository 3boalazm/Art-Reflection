import type { Config, Orientation } from "@/lib/pricing/types";
import type { Bilingual } from "@/lib/types";

/**
 * Catalog shapes the storefront reads (06 §3). These are the app's own
 * types, not Payload's generated ones: every data source (the Payload
 * adapter, the in-memory adapter used by local development and tests) maps
 * into them, so no page depends on where the catalog is stored.
 */

export const TAG_TYPES = ["mood", "room", "style", "color", "subject"] as const;
export type TagType = (typeof TAG_TYPES)[number];

export interface Tag {
  type: TagType;
  slug: string;
  name: Bilingual;
  order: number;
}

export interface ArtworkImage {
  /** Site-relative path today; an R2 media key once uploads land (CAT-02). */
  src: string;
  width: number;
  height: number;
  /** Loading-state colour behind the image (content data, not a design token). */
  swatchHex: string;
}

export interface Artwork {
  slug: string;
  /** Four digits, used in SKUs and never reused (06 §3). */
  code: string;
  title: Bilingual;
  alt: Bilingual;
  description: Bilingual;
  image: ArtworkImage;
  orientation: Orientation;
  availableSizes: string[];
  tierCode: string;
  defaultConfig: Config;
  moods: string[];
  rooms: string[];
  styles: string[];
  colors: string[];
  subjects: string[];
  curatorRank: number;
  /** ISO date-time. */
  publishedAt: string;
}

/** An artwork as listings show it: with the cheapest price the pricing engine finds. */
export interface ListedArtwork extends Artwork {
  fromPriceMinor: number | null;
}

export interface ArtCollection {
  slug: string;
  title: Bilingual;
  pointOfView: Bilingual;
  artworkSlugs: string[];
  featured: boolean;
  order: number;
}

/**
 * `preview`: the catalog, prices and delivery are placeholders awaiting the
 * owner's answers (blueprint Q4-Q10). Orders are recorded as requests and
 * nothing is charged. `live` is reserved for a real launch.
 */
export type StoreMode = "preview" | "live";

export interface StoreSettings {
  mode: StoreMode;
}

export function tagSlugsOf(artwork: Artwork, type: TagType): string[] {
  switch (type) {
    case "mood":
      return artwork.moods;
    case "room":
      return artwork.rooms;
    case "style":
      return artwork.styles;
    case "color":
      return artwork.colors;
    case "subject":
      return artwork.subjects;
  }
}
