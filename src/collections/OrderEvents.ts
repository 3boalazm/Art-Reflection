import type { CollectionConfig } from "payload";

import { enumText, serverWrittenAccess } from "./shared";

/**
 * The order's history (06 §7 "Order event"): one row per status change or
 * note, written in the same transaction as the change it records. Append
 * only, twice over: nobody may update or delete through Payload, and a
 * database trigger (constraints migration) refuses UPDATE and DELETE even
 * for server code.
 */
export const OrderEvents: CollectionConfig = {
  slug: "order-events",
  access: serverWrittenAccess,
  admin: {
    defaultColumns: ["order", "type", "from", "to", "createdAt"],
    useAsTitle: "to",
  },
  fields: [
    { name: "order", type: "relationship", index: true, relationTo: "orders", required: true },
    enumText("type", ["status", "note"]),
    { name: "from", type: "text" },
    { name: "to", type: "text", required: true },
    { name: "actor", type: "json", required: true },
    { name: "reason", type: "text" },
  ],
};
