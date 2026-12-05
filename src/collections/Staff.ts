import type { CollectionConfig } from "payload";

import { recordAuditLog } from "@/lib/audit/service";

/**
 * Minimal staff auth collection so the Payload admin can boot and someone can
 * sign in (D18). Roles, lockout and the required second factor are ADM-01's
 * job, not F-01's — this collection is deliberately bare until then.
 *
 * The audit hooks below are F-04's concrete example of 06 §18's rule: every
 * staff-mutating collection calls `recordAuditLog()` from its own hooks.
 * Future collections that mutate staff-visible records (price rules, promo
 * codes, settings, users, orders, refunds, stock adjustments) must do the
 * same.
 */
export const Staff: CollectionConfig = {
  slug: "staff",
  auth: true,
  admin: {
    useAsTitle: "email",
  },
  fields: [],
  hooks: {
    afterChange: [
      async ({ doc, operation, previousDoc, req }) => {
        await recordAuditLog({
          action: operation === "create" ? "create" : "update",
          after: doc,
          before: operation === "update" ? previousDoc : undefined,
          entityId: doc.id,
          entityType: "staff",
          req,
        });
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        await recordAuditLog({
          action: "delete",
          before: doc,
          entityId: doc.id,
          entityType: "staff",
          req,
        });
      },
    ],
  },
};
