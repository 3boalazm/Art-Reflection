import type { ReferenceData } from "@/lib/pricing/types";
import type { ShippingZone } from "@/lib/shipping/types";

import type { ArtCollection, Artwork, StoreSettings, Tag } from "./types";

/**
 * Everything the storefront reads that staff manage: the published catalog,
 * the pricing reference data and the store's mode. One snapshot, because
 * the catalog is small and every page needs most of it; `queries.ts` caches
 * it and derives the rest.
 */
export interface CatalogSnapshot {
  artworks: Artwork[];
  tags: Tag[];
  collections: ArtCollection[];
  reference: ReferenceData;
  shippingZones: ShippingZone[];
  settings: StoreSettings;
}

export interface CatalogRepository {
  /** Published works and active reference rows only. */
  loadSnapshot(): Promise<CatalogSnapshot>;
}
