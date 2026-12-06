import type { CollectionConfig } from "payload";

import { catalogAccess, catalogHooks, integer, PREVIEW_CATALOG_NOTE, PRICING_TAGS } from "./shared";

/**
 * One cell of the price matrix (06 §4 "Price rule"): a size, optionally a
 * frame, optionally a mount. The constraints migration makes the triple
 * unique (nulls included), refuses a mount without a frame and requires a
 * positive price. Only `src/lib/pricing` turns these into prices.
 */
export const PriceRules: CollectionConfig = {
  slug: "price-rules",
  access: catalogAccess,
  admin: {
    defaultColumns: ["sizeCode", "frameCode", "mountCode", "basePriceMinor", "active"],
    description: PREVIEW_CATALOG_NOTE,
    useAsTitle: "sizeCode",
  },
  fields: [
    { name: "sizeCode", type: "text", required: true },
    { name: "frameCode", type: "text", admin: { description: "Empty = unframed print." } },
    { name: "mountCode", type: "text", admin: { description: "Empty = no mount. A mount needs a frame." } },
    integer("basePriceMinor", { min: 1 }),
    { name: "active", type: "checkbox", defaultValue: true },
  ],
  hooks: catalogHooks("price-rules", PRICING_TAGS),
};
