import { seedReferenceData } from "@/lib/pricing/seed-reference";
import { seedShippingZones } from "@/lib/shipping/seed-zones";

import type { CatalogRepository } from "../port";
import { seedArtworks, seedCollections, seedTags } from "../seed-catalog";

/**
 * Serves the preview catalog straight from the seed modules. Used by local
 * development and the end-to-end suite when no disposable database is
 * available (`DATA_BACKEND=memory`), and by unit tests. `src/lib/env.ts`
 * refuses this backend in a production deployment.
 */
export const memoryCatalogRepository: CatalogRepository = {
  async loadSnapshot() {
    return {
      artworks: seedArtworks,
      tags: seedTags,
      collections: seedCollections,
      reference: seedReferenceData,
      shippingZones: seedShippingZones,
      settings: { mode: "preview" },
    };
  },
};
