import type { CollectionConfig } from "payload";

/**
 * Minimal staff auth collection so the Payload admin can boot and someone can
 * sign in (D18). Roles, lockout, audit log and the required second factor are
 * ADM-01's job, not F-01's — this collection is deliberately bare until then.
 */
export const Staff: CollectionConfig = {
  slug: "staff",
  auth: true,
  admin: {
    useAsTitle: "email",
  },
  fields: [],
};
