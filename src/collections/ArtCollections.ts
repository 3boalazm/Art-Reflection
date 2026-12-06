import type { CollectionConfig } from "payload";

import { bilingual, catalogAccess, catalogHooks, enumText, integer, PREVIEW_CATALOG_NOTE, PUBLISH_STATUSES } from "./shared";

/**
 * A curated set of works with a point of view (06 §3 "Collection"). The
 * slug is `art-collections` because "collections" already means something
 * in Payload. The order of `artworks` is the order the storefront shows.
 */
export const ArtCollections: CollectionConfig = {
  slug: "art-collections",
  access: catalogAccess,
  admin: {
    defaultColumns: ["slug", "status", "featured", "order"],
    description: PREVIEW_CATALOG_NOTE,
    useAsTitle: "slug",
  },
  fields: [
    bilingual("title"),
    { name: "slug", type: "text", index: true, required: true, unique: true },
    bilingual("pointOfView"),
    { name: "artworks", type: "relationship", hasMany: true, relationTo: "artworks" },
    { name: "featured", type: "checkbox", defaultValue: false },
    integer("order", { defaultValue: 0 }),
    enumText("status", PUBLISH_STATUSES, { defaultValue: "draft" }),
  ],
  hooks: catalogHooks("art-collections"),
};
