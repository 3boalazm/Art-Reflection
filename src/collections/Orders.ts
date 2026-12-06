import type { CollectionConfig } from "payload";

import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES, PENDING_STEPS } from "@/lib/orders/types";

import { enumText, integer, serverWrittenAccess } from "./shared";

/**
 * An order (06 §7): a full snapshot of what was requested, so later catalog
 * or price edits never rewrite history. Written only by
 * `src/lib/orders/adapters/payload.ts`; `status` and `pendingStep` change
 * only through the order service's transition map, which appends an
 * `order-events` row in the same transaction. Nobody edits a row by hand.
 *
 * The blueprint's separate `order-lines` table is folded into the `lines`
 * snapshot for this build. The constraints migration adds the CHECKs
 * (allowed statuses, `pending` exactly when `pendingStep` is set, the
 * total's arithmetic, non-negative money) and one order per cart.
 */
export const Orders: CollectionConfig = {
  slug: "orders",
  access: serverWrittenAccess,
  admin: {
    defaultColumns: ["number", "status", "pendingStep", "storeMode", "totalMinor", "placedAt"],
    useAsTitle: "number",
  },
  fields: [
    integer("number", { index: true, min: 1, unique: true }),
    // The hashes below unlock or deduplicate an order: never sent to a browser, not even to staff.
    { name: "accessTokenHash", type: "text", access: { read: () => false }, required: true },
    { name: "idempotencyKey", type: "text", access: { read: () => false }, index: true, required: true, unique: true },
    { name: "idempotencyRequestHash", type: "text", access: { read: () => false }, required: true },
    { name: "cart", type: "relationship", relationTo: "carts" },
    enumText("status", ORDER_STATUSES),
    enumText("pendingStep", PENDING_STEPS, { required: false }),
    enumText("paymentMethod", PAYMENT_METHODS),
    enumText("paymentStatus", PAYMENT_STATUSES),
    enumText("storeMode", ["preview", "live"]),
    { name: "contact", type: "json", required: true },
    { name: "shippingAddress", type: "json", required: true },
    enumText("locale", ["en", "ar"]),
    integer("subtotalMinor"),
    integer("wallDiscountMinor"),
    integer("promoDiscountMinor"),
    integer("shippingMinor"),
    { name: "shippingPending", type: "checkbox", defaultValue: false },
    integer("codFeeMinor"),
    integer("taxMinor"),
    integer("totalMinor"),
    { name: "currency", type: "text", defaultValue: "EGP", required: true },
    { name: "lines", type: "json", required: true },
    { name: "wallGroups", type: "json" },
    { name: "customerNote", type: "textarea" },
    { name: "placedAt", type: "date", required: true },
  ],
};
