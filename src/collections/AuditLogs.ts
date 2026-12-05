import type { CollectionConfig } from "payload";

/**
 * Append-only audit trail (06 §18, 06 §1 "Constraints Payload doesn't
 * generate"). Nobody — staff included — may create, update or delete a row
 * through the admin UI, REST or GraphQL; rows exist only because
 * `src/lib/audit/service.ts`'s `recordAuditLog()` wrote them from a Local
 * API call, which bypasses `access.create` by default.
 *
 * No `updatedAt`: rows are never updated, so `timestamps` is off and
 * `createdAt` is declared explicitly instead.
 */
export const AuditLogs: CollectionConfig = {
  slug: "audit-logs",
  access: {
    create: () => false,
    delete: () => false,
    read: ({ req }) => Boolean(req.user),
    update: () => false,
  },
  admin: {
    defaultColumns: ["entityType", "entityId", "action", "actor", "createdAt"],
    useAsTitle: "action",
  },
  fields: [
    {
      name: "actor",
      type: "relationship",
      admin: { readOnly: true },
      relationTo: "staff",
    },
    {
      name: "action",
      type: "select",
      admin: { readOnly: true },
      options: [
        { label: "Create", value: "create" },
        { label: "Update", value: "update" },
        { label: "Delete", value: "delete" },
      ],
      required: true,
    },
    {
      name: "entityType",
      type: "text",
      admin: { readOnly: true },
      index: true,
      required: true,
    },
    {
      name: "entityId",
      type: "text",
      admin: { readOnly: true },
      index: true,
      required: true,
    },
    {
      name: "changes",
      type: "json",
      admin: { readOnly: true },
    },
    {
      name: "requestId",
      type: "text",
      admin: { readOnly: true },
      required: true,
    },
    {
      name: "createdAt",
      type: "date",
      admin: { readOnly: true },
      defaultValue: () => new Date().toISOString(),
      required: true,
    },
  ],
  timestamps: false,
};
