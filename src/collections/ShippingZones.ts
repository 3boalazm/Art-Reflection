import type { CollectionConfig } from "payload";

import { bilingual, catalogAccess, catalogHooks, integer, PREVIEW_CATALOG_NOTE, PRICING_TAGS } from "./shared";

/** A delivery zone (06 §4 "Shipping zone"). Fees are per order, in piasters. */
export const ShippingZones: CollectionConfig = {
  slug: "shipping-zones",
  access: catalogAccess,
  admin: {
    defaultColumns: ["code", "feeMinor", "largeItemSurchargeMinor", "codAvailable"],
    description: PREVIEW_CATALOG_NOTE,
    useAsTitle: "code",
  },
  fields: [
    { name: "code", type: "text", index: true, required: true, unique: true },
    bilingual("name"),
    integer("feeMinor"),
    integer("largeItemSurchargeMinor"),
    integer("freeOverMinor", { required: false }),
    integer("transitDaysMin"),
    integer("transitDaysMax"),
    { name: "codAvailable", type: "checkbox", defaultValue: true },
  ],
  hooks: catalogHooks("shipping-zones", PRICING_TAGS),
};
