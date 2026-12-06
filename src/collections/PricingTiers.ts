import type { CollectionConfig } from "payload";

import { catalogAccess, catalogHooks, integer, PREVIEW_CATALOG_NOTE, PRICING_TAGS } from "./shared";

/** A price multiplier an artwork names by code (06 §4 "Pricing tier"). 10000 bps = the base price. */
export const PricingTiers: CollectionConfig = {
  slug: "pricing-tiers",
  access: catalogAccess,
  admin: {
    defaultColumns: ["code", "multiplierBps"],
    description: PREVIEW_CATALOG_NOTE,
    useAsTitle: "code",
  },
  fields: [
    { name: "code", type: "text", index: true, required: true, unique: true },
    integer("multiplierBps", { min: 1 }),
  ],
  hooks: catalogHooks("pricing-tiers", PRICING_TAGS),
};
