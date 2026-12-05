import { randomUUID } from "node:crypto";

import type { PayloadRequest } from "payload";

/**
 * Payload imports are allowed here (not in the rest of `src/lib/audit/`) —
 * `service.ts` is the exempt file per `eslint.config.mjs`'s
 * `no-restricted-imports` rule (08 §3).
 */

export type AuditAction = "create" | "delete" | "update";

export type RecordAuditLogArgs = {
  action: AuditAction;
  after?: unknown;
  before?: unknown;
  entityId: number | string;
  entityType: string;
  req: PayloadRequest;
};

// Keyed on the request object so every audit row written while handling one
// HTTP request (e.g. a bulk update that touches several documents) shares a
// single `requestId`, as 06 §18 intends.
const requestIds = new WeakMap<PayloadRequest, string>();

function resolveRequestId(req: PayloadRequest): string {
  const cached = requestIds.get(req);
  if (cached) {
    return cached;
  }
  const headerValue = req.headers?.get?.("x-request-id");
  const id = headerValue && headerValue.length > 0 ? headerValue : randomUUID();
  requestIds.set(req, id);
  return id;
}

/**
 * Writes one append-only `audit-logs` row (06 §18). Called from a mutating
 * collection's `afterChange`/`afterDelete` hooks — every staff-mutating
 * collection this project adds (price rules, promo codes, settings, users,
 * orders, refunds, stock adjustments) must call this, not write its own
 * audit row.
 *
 * Runs `req` through to `payload.create` so the audit row lands in the same
 * transaction as the mutation it records (08 §9's "same transaction" rule
 * for lifecycle events applies here too).
 */
export async function recordAuditLog({ action, after, before, entityId, entityType, req }: RecordAuditLogArgs): Promise<void> {
  const actor = typeof req.user?.id !== "undefined" ? req.user.id : undefined;

  await req.payload.create({
    collection: "audit-logs",
    data: {
      action,
      actor,
      changes: {
        after: after ?? null,
        before: before ?? null,
      },
      entityId: String(entityId),
      entityType,
      requestId: resolveRequestId(req),
    },
    req,
  });
}
