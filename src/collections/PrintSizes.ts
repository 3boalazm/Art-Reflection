import type { CollectionConfig } from "payload";

import { catalogAccess, catalogHooks, integer, PREVIEW_CATALOG_NOTE, PRICING_TAGS } from "./shared";

/** A sheet size (06 §4 "Print size"). `resolveConfiguration()` turns these into framed sizes; nothing else may. */
export const PrintSizes: CollectionConfig = {
  slug: "print-sizes",
  access: catalogAccess,
  admin: {
    defaultColumns: ["code", "shortMm", "longMm", "sellable", "order"],
    description: PREVIEW_CATALOG_NOTE,
    useAsTitle: "code",
  },
  fields: [
    { name: "code", type: "text", index: true, required: true, unique: true },
    integer("shortMm", { min: 1 }),
    integer("longMm", { min: 1 }),
    {
      name: "mountedFrameSizeCode",
      type: "text",
      admin: { description: "The frame size a mounted print of this size goes into. Empty = it cannot take a mount." },
    },
    { name: "sellable", type: "checkbox", defaultValue: true },
    integer("order", { defaultValue: 0 }),
  ],
  hooks: catalogHooks("print-sizes", PRICING_TAGS),
};
