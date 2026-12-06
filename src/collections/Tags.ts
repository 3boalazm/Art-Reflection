import type { CollectionConfig } from "payload";

import { TAG_TYPES } from "@/lib/catalog/types";

import { bilingual, catalogAccess, catalogHooks, enumText, integer, PREVIEW_CATALOG_NOTE } from "./shared";

/**
 * Taxonomy (06 §3 "Tag"): moods, rooms, styles, colour families and
 * subjects. A slug is unique within its type; that pair's UNIQUE constraint
 * is in the constraints migration, because Payload can only declare
 * single-column uniqueness.
 */
export const Tags: CollectionConfig = {
  slug: "tags",
  access: catalogAccess,
  admin: {
    defaultColumns: ["slug", "type", "order", "active"],
    description: PREVIEW_CATALOG_NOTE,
    useAsTitle: "slug",
  },
  fields: [
    enumText("type", TAG_TYPES),
    { name: "slug", type: "text", index: true, required: true },
    bilingual("name"),
    integer("order", { defaultValue: 0 }),
    { name: "active", type: "checkbox", defaultValue: true },
  ],
  hooks: catalogHooks("tags"),
};
