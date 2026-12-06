import type { CollectionConfig } from "payload";

import { enumText, integer, serverWrittenAccess } from "./shared";

/**
 * A visitor's cart (06 §6). It stores what was chosen, never what it costs:
 * prices are computed on read by `src/lib/pricing`. Rows are written only by
 * `src/lib/cart/adapters/payload.ts`; staff may look, nobody edits by hand.
 *
 * `version` is the optimistic-concurrency counter every write compares
 * against, and `tokenHash` is the SHA-256 of the cookie token (the token
 * itself is never stored).
 */
export const Carts: CollectionConfig = {
  slug: "carts",
  access: serverWrittenAccess,
  admin: {
    defaultColumns: ["id", "status", "version", "orderNumber", "updatedAt"],
  },
  fields: [
    {
      name: "tokenHash",
      type: "text",
      // Never leaves the server, not even to staff: only Local API calls with `overrideAccess` read it.
      access: { read: () => false },
      index: true,
      required: true,
      unique: true,
    },
    enumText("status", ["active", "converted"], { defaultValue: "active" }),
    integer("version", { defaultValue: 1, min: 1 }),
    { name: "lines", type: "json" },
    { name: "groups", type: "json" },
    integer("orderNumber", { required: false }),
    { name: "expiresAt", type: "date" },
  ],
};
