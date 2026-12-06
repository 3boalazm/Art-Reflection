import { revalidateTag } from "next/cache";
import type { Access, CollectionConfig, Field, GlobalAfterChangeHook } from "payload";

import { recordAuditLog } from "@/lib/audit/service";

/**
 * Building blocks every catalog and commerce collection shares, so the
 * conventions in 06 §1 are written once:
 * - bilingual text is a group of two required columns (`title_en`,
 *   `title_ar`), not Payload localization;
 * - status-like values are `text` validated here and CHECKed in a
 *   hand-written migration, never a `select` (which would create a Postgres
 *   enum type);
 * - money, lengths and rates are whole numbers.
 */

// ---- Access ----

/** Staff only. The storefront reads through the Local API with `overrideAccess: true`. */
export const staffOnly: Access = ({ req }) => Boolean(req.user);

/** Nobody through the admin, REST or GraphQL: only server code with `overrideAccess` writes these rows. */
export const nobody: Access = () => false;

export const catalogAccess: NonNullable<CollectionConfig["access"]> = {
  create: staffOnly,
  delete: staffOnly,
  read: staffOnly,
  update: staffOnly,
};

export const serverWrittenAccess: NonNullable<CollectionConfig["access"]> = {
  create: nobody,
  delete: nobody,
  read: staffOnly,
  update: nobody,
};

// ---- Fields ----

const REQUIRED = "This field is required.";

export const PUBLISH_STATUSES = ["draft", "published", "archived"] as const;

export const PREVIEW_CATALOG_NOTE =
  "The rows loaded by the seed script are the preview catalog: placeholders for building and testing, to be replaced by the launch catalog.";

type BilingualOptions = { textarea?: boolean };

/** Two required columns, `<name>_en` and `<name>_ar`. Neither language falls back to the other (06 §1). */
export function bilingual(name: string, { textarea = false }: BilingualOptions = {}): Field {
  const fields: Field[] = textarea
    ? [
        { name: "en", type: "textarea", label: "English", required: true },
        { name: "ar", type: "textarea", admin: { rtl: true }, label: "Arabic", required: true },
      ]
    : [
        { name: "en", type: "text", label: "English", required: true },
        { name: "ar", type: "text", admin: { rtl: true }, label: "Arabic", required: true },
      ];
  return { name, type: "group", fields };
}

type EnumTextOptions<T extends string> = {
  defaultValue?: T;
  index?: boolean;
  required?: boolean;
};

/** A `text` column that only accepts `values`. The matching CHECK constraint lives in the constraints migration. */
export function enumText<T extends string>(
  name: string,
  values: readonly T[],
  { defaultValue, index, required = true }: EnumTextOptions<T> = {},
): Field {
  const allowed: readonly string[] = values;
  return {
    name,
    type: "text",
    admin: { description: `One of: ${values.join(", ")}.` },
    defaultValue,
    index,
    required,
    // A custom validator replaces Payload's own, so it also has to enforce `required`.
    validate: (value: null | string | undefined) => {
      if (value === null || value === undefined || value === "") {
        return required ? REQUIRED : true;
      }
      return allowed.includes(value) ? true : `Must be one of: ${values.join(", ")}.`;
    },
  };
}

type IntegerOptions = {
  defaultValue?: number;
  index?: boolean;
  min?: number;
  required?: boolean;
  unique?: boolean;
};

/** A whole number: piasters (`*Minor`), millimetres (`*Mm`), basis points (`*Bps`), ranks and counts. */
export function integer(
  name: string,
  { defaultValue, index, min = 0, required = true, unique }: IntegerOptions = {},
): Field {
  return {
    name,
    type: "number",
    defaultValue,
    index,
    required,
    unique,
    validate: (value: null | number | undefined) => {
      if (value === null || value === undefined) {
        return required ? REQUIRED : true;
      }
      if (typeof value !== "number" || !Number.isSafeInteger(value)) {
        return "Must be a whole number.";
      }
      return value >= min ? true : `Must be at least ${min}.`;
    },
  };
}

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

/** A six-digit hex colour. These are content colours (a frame's swatch, a mount), not design tokens (06 §3). */
export function hexColor(name: string): Field {
  return {
    name,
    type: "text",
    required: true,
    validate: (value: null | string | undefined) => {
      if (!value) {
        return REQUIRED;
      }
      return HEX_COLOR.test(value) ? true : "Must be a six-digit hex colour, for example #1A1A1A.";
    },
  };
}

// ---- Hooks ----

/** Must match `CATALOG_TAG` and `PRICING_TAG` in `src/lib/catalog/queries.ts` (not imported: that file is `server-only`). */
export type StorefrontTag = "catalog" | "pricing";

/**
 * What Next throws when `revalidateTag` runs with no request behind it: the
 * seed script, the Payload CLI and the integration tests all run these
 * hooks outside Next. There is no storefront cache to invalidate there.
 */
const OUTSIDE_NEXT_REQUEST = "static generation store missing";

export function revalidateStorefront(tags: readonly StorefrontTag[]): void {
  for (const tag of tags) {
    try {
      revalidateTag(tag, "max");
    } catch (error) {
      if (error instanceof Error && error.message.includes(OUTSIDE_NEXT_REQUEST)) {
        continue;
      }
      throw error;
    }
  }
}

/**
 * Hooks for a collection staff manage and the storefront reads: every
 * change writes an audit row in the same transaction (06 §18) and marks the
 * cached catalog stale. Pricing collections pass `["catalog", "pricing"]`.
 */
export function catalogHooks(
  entityType: string,
  tags: readonly StorefrontTag[] = ["catalog"],
): NonNullable<CollectionConfig["hooks"]> {
  return {
    afterChange: [
      async ({ doc, operation, previousDoc, req }) => {
        await recordAuditLog({
          action: operation === "create" ? "create" : "update",
          after: doc,
          before: operation === "update" ? previousDoc : undefined,
          entityId: doc.id,
          entityType,
          req,
        });
        revalidateStorefront(tags);
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        await recordAuditLog({
          action: "delete",
          before: doc,
          entityId: doc.id,
          entityType,
          req,
        });
        revalidateStorefront(tags);
      },
    ],
  };
}

export const PRICING_TAGS: readonly StorefrontTag[] = ["catalog", "pricing"];

/** The same for a global: there is one row, so the entity id is the global's slug. */
export function globalHooks(slug: string, tags: readonly StorefrontTag[]): { afterChange: GlobalAfterChangeHook[] } {
  return {
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        await recordAuditLog({
          action: "update",
          after: doc,
          before: previousDoc,
          entityId: slug,
          entityType: slug,
          req,
        });
        revalidateStorefront(tags);
      },
    ],
  };
}
