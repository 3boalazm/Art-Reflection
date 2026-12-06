import type { CollectionConfig, Field } from "payload";

import type { TagType } from "@/lib/catalog/types";

import {
  bilingual,
  catalogAccess,
  catalogHooks,
  enumText,
  hexColor,
  integer,
  PREVIEW_CATALOG_NOTE,
  PUBLISH_STATUSES,
} from "./shared";

const ARTWORK_CODE = /^[0-9]{4}$/;

/** One has-many relationship per tag type, so the admin only offers tags of that type. */
const tagsOf = (name: string, type: TagType): Field => ({
  name,
  type: "relationship",
  filterOptions: { type: { equals: type } },
  hasMany: true,
  relationTo: "tags",
});

/**
 * A work the store sells as a print (06 §3 "Artwork"). Only `published`
 * rows reach the storefront. Sizes, frames, mounts and tiers are named by
 * their reference-data codes; `src/lib/pricing` resolves and prices them.
 */
export const Artworks: CollectionConfig = {
  slug: "artworks",
  access: catalogAccess,
  admin: {
    defaultColumns: ["slug", "code", "status", "tierCode", "curatorRank"],
    description: PREVIEW_CATALOG_NOTE,
    useAsTitle: "slug",
  },
  fields: [
    bilingual("title"),
    { name: "slug", type: "text", index: true, required: true, unique: true },
    {
      name: "code",
      type: "text",
      admin: { description: "Four digits. Goes into every SKU and is never reused." },
      required: true,
      unique: true,
      validate: (value: null | string | undefined) => {
        if (!value) {
          return "This field is required.";
        }
        return ARTWORK_CODE.test(value) ? true : "Must be exactly four digits, for example 0142.";
      },
    },
    bilingual("alt"),
    bilingual("description", { textarea: true }),
    {
      name: "image",
      type: "group",
      fields: [
        {
          name: "src",
          type: "text",
          admin: { description: "Site-relative path today; an R2 media key once uploads land." },
          required: true,
        },
        integer("width", { min: 1 }),
        integer("height", { min: 1 }),
        hexColor("swatchHex"),
      ],
    },
    enumText("orientation", ["portrait", "landscape"]),
    {
      name: "availableSizes",
      type: "json",
      admin: { description: 'Print-size codes this work may be sold in, for example ["A4", "A3", "A2"].' },
      required: true,
      validate: (value: unknown) => {
        const valid =
          Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "string" && item.length > 0);
        return valid ? true : "Must be a non-empty list of print-size codes.";
      },
    },
    { name: "tierCode", type: "text", defaultValue: "standard", required: true },
    {
      name: "defaultConfig",
      type: "group",
      fields: [
        { name: "size", type: "text", required: true },
        { name: "frame", type: "text", admin: { description: "Empty = unframed." } },
        { name: "mount", type: "text", admin: { description: "Empty = no mount. A mount needs a frame." } },
      ],
    },
    tagsOf("moods", "mood"),
    tagsOf("rooms", "room"),
    tagsOf("styles", "style"),
    tagsOf("colors", "color"),
    tagsOf("subjects", "subject"),
    integer("curatorRank", { defaultValue: 0, index: true }),
    enumText("status", PUBLISH_STATUSES, { defaultValue: "draft", index: true }),
    { name: "publishedAt", type: "date" },
  ],
  hooks: catalogHooks("artworks"),
};
