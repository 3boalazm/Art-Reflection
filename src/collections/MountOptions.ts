import type { CollectionConfig } from "payload";

import { bilingual, catalogAccess, catalogHooks, hexColor, integer, PREVIEW_CATALOG_NOTE, PRICING_TAGS } from "./shared";

/** A mount (passe-partout) colour (06 §4 "Mount option"). */
export const MountOptions: CollectionConfig = {
  slug: "mount-options",
  access: catalogAccess,
  admin: {
    defaultColumns: ["code", "skuCode", "overlapMm", "active", "order"],
    description: PREVIEW_CATALOG_NOTE,
    useAsTitle: "code",
  },
  fields: [
    { name: "code", type: "text", index: true, required: true, unique: true },
    { name: "skuCode", type: "text", required: true, unique: true },
    bilingual("name"),
    hexColor("hex"),
    integer("overlapMm"),
    { name: "active", type: "checkbox", defaultValue: true },
    integer("order", { defaultValue: 0 }),
  ],
  hooks: catalogHooks("mount-options", PRICING_TAGS),
};
