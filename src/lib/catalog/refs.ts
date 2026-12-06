import type { ArtworkRef } from "@/lib/pricing/types";

import type { Artwork } from "./types";

/** The slice of an artwork the pricing engine needs. */
export function toArtworkRef(artwork: Pick<Artwork, "code" | "orientation" | "availableSizes" | "tierCode">): ArtworkRef {
  return {
    code: artwork.code,
    orientation: artwork.orientation,
    availableSizes: artwork.availableSizes,
    tierCode: artwork.tierCode,
  };
}
