import type { CollectionConfig } from "payload";

import { catalogAccess, catalogHooks, integer, PREVIEW_CATALOG_NOTE, PRICING_TAGS } from "./shared";

/** A wall discount: from this many framed pieces in one wall, take this much off (06 §4 "Wall bundle rule"). */
export const WallBundleRules: CollectionConfig = {
  slug: "wall-bundle-rules",
  access: catalogAccess,
  admin: {
    defaultColumns: ["name", "minFramedPieces", "discountBps", "active"],
    description: PREVIEW_CATALOG_NOTE,
    useAsTitle: "name",
  },
  fields: [
    { name: "name", type: "text", required: true },
    integer("minFramedPieces", { min: 1 }),
    integer("discountBps"),
    { name: "active", type: "checkbox", defaultValue: true },
    { name: "startsAt", type: "date", admin: { description: "Empty = already running." } },
    { name: "endsAt", type: "date", admin: { description: "Empty = no end." } },
  ],
  hooks: catalogHooks("wall-bundle-rules", PRICING_TAGS),
};
