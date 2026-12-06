import type { CollectionConfig } from "payload";

import { bilingual, catalogAccess, catalogHooks, hexColor, integer, PREVIEW_CATALOG_NOTE, PRICING_TAGS } from "./shared";

/** A frame moulding (06 §4 "Frame profile"). */
export const FrameProfiles: CollectionConfig = {
  slug: "frame-profiles",
  access: catalogAccess,
  admin: {
    defaultColumns: ["code", "skuCode", "faceWidthMm", "active", "order"],
    description: PREVIEW_CATALOG_NOTE,
    useAsTitle: "code",
  },
  fields: [
    { name: "code", type: "text", index: true, required: true, unique: true },
    { name: "skuCode", type: "text", required: true, unique: true },
    bilingual("name"),
    integer("faceWidthMm", { min: 1 }),
    integer("rebateMm"),
    integer("depthMm", { min: 1 }),
    hexColor("swatchHex"),
    { name: "active", type: "checkbox", defaultValue: true },
    integer("order", { defaultValue: 0 }),
  ],
  hooks: catalogHooks("frame-profiles", PRICING_TAGS),
};
