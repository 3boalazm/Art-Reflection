import config from "@payload-config";
import { sql } from "@payloadcms/db-postgres";
import { getPayload, type Payload, type Where } from "payload";

import { cartRowId } from "@/lib/cart/adapters/payload";
import type { AppLocale } from "@/lib/types";
import type { Order as OrderRow, OrderEvent as OrderEventRow } from "@/payload-types";

import type { CreateOrderResult, OrderRepository } from "../port";
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PENDING_STEPS,
  type OrderAddress,
  type OrderContact,
  type OrderEvent,
  type OrderLine,
  type OrderState,
  type OrderWallGroup,
  type StoredOrder,
} from "../types";

/**
 * Orders in the `orders` and `order-events` collections (06 §7). Both are
 * closed to everyone but this file: every call passes `overrideAccess`.
 *
 * Two rules shape the writes (CLAUDE.md "State, data, integrations"):
 * - a status change and its event are one transaction, so history can
 *   never disagree with the row;
 * - every "only while it is still X" is a single conditional UPDATE
 *   (`payload.db.updateOne` with `options.atomic`), never a read followed by
 *   a write. See the cart adapter for why `payload.update({ where })` is
 *   not enough.
 *
 * The database backs each rule with a constraint of its own (the
 * constraints migration): unique idempotency key, one order per cart, the
 * status CHECKs and the append-only trigger on `order_events`.
 */

// ---- Row mapping ----

const toIso = (value: string): string => new Date(value).toISOString();

const oneOf = <T extends string>(values: readonly T[], value: unknown, fallback: T): T =>
  values.find((item) => item === value) ?? fallback;

const arrayOf = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

export function toStoredOrder(row: OrderRow): StoredOrder {
  const cart = row.cart ?? null;
  return {
    number: row.number,
    // The CHECK constraints make the fallbacks unreachable; they only keep the types honest.
    status: oneOf(ORDER_STATUSES, row.status, "pending"),
    pendingStep: PENDING_STEPS.find((step) => step === row.pendingStep) ?? null,
    paymentMethod: oneOf(PAYMENT_METHODS, row.paymentMethod, "unset"),
    paymentStatus: oneOf(PAYMENT_STATUSES, row.paymentStatus, "unpaid"),
    storeMode: row.storeMode === "live" ? "live" : "preview",
    // JSON snapshots written only by this adapter, from values the order core built.
    contact: row.contact as unknown as OrderContact,
    shippingAddress: row.shippingAddress as unknown as OrderAddress,
    locale: oneOf<AppLocale>(["en", "ar"], row.locale, "en"),
    subtotalMinor: row.subtotalMinor,
    wallDiscountMinor: row.wallDiscountMinor,
    promoDiscountMinor: row.promoDiscountMinor,
    shippingMinor: row.shippingMinor,
    shippingPending: row.shippingPending === true,
    codFeeMinor: row.codFeeMinor,
    taxMinor: row.taxMinor,
    totalMinor: row.totalMinor,
    currency: "EGP",
    lines: arrayOf<OrderLine>(row.lines),
    wallGroups: arrayOf<OrderWallGroup>(row.wallGroups),
    customerNote: row.customerNote ? row.customerNote : null,
    placedAt: toIso(row.placedAt),
    accessTokenHash: row.accessTokenHash,
    idempotencyKey: row.idempotencyKey,
    idempotencyRequestHash: row.idempotencyRequestHash,
    cartId: cart === null ? "" : String(typeof cart === "number" ? cart : cart.id),
  };
}

const ACTOR_TYPES = ["system", "staff", "customer"] as const;

export function toOrderEvent(row: OrderEventRow): OrderEvent {
  const actor = row.actor as { type?: unknown } | null;
  return {
    type: row.type === "note" ? "note" : "status",
    from: row.from ? row.from : null,
    to: row.to,
    actor: { type: oneOf(ACTOR_TYPES, actor?.type, "system") },
    reason: row.reason ? row.reason : null,
    createdAt: toIso(row.createdAt),
  };
}

// ---- Unique violations ----

type ErrorLike = {
  cause?: unknown;
  code?: unknown;
  constraint?: unknown;
  data?: { errors?: unknown };
  detail?: unknown;
  name?: unknown;
};

const text = (value: unknown): string => (typeof value === "string" ? value : "");

/**
 * What a unique violation was about, as one lowercase string to search, or
 * null when `error` is not a unique violation.
 *
 * Postgres reports one as SQLSTATE 23505 with the constraint's name and a
 * `Key (column)=(value) already exists.` detail. Payload's adapter catches
 * that and rethrows a `ValidationError` whose entries carry the field path
 * (or the column, for a constraint it does not know) and the table name.
 * Both shapes are read, anywhere along the `cause` chain, so this keeps
 * working whichever layer the error surfaces from.
 */
export function uniqueViolationSubject(error: unknown): string | null {
  const subjects: string[] = [];
  let found = false;
  let current: unknown = error;

  for (let depth = 0; depth < 5 && typeof current === "object" && current !== null; depth += 1) {
    const candidate = current as ErrorLike;

    if (candidate.code === "23505") {
      found = true;
      subjects.push(text(candidate.constraint), text(candidate.detail));
    }

    const entries = candidate.name === "ValidationError" ? candidate.data?.errors : undefined;
    if (Array.isArray(entries)) {
      for (const entry of entries as { message?: unknown; path?: unknown; tableName?: unknown }[]) {
        // Only the adapter's unique-violation errors name a table; a field that merely failed validation does not.
        if (typeof entry?.tableName === "string") {
          found = true;
          subjects.push(text(entry.path));
        }
      }
    }

    current = candidate.cause;
  }

  // `idempotencyKey`, `idempotency_key` and `orders_idempotency_key_idx` all read the same.
  return found ? subjects.join(" ").toLowerCase().replace(/[^a-z ]/g, "") : null;
}

/** Maps a unique violation on `orders` to the port's reason, or null for anything else (which is rethrown). */
function duplicateReason(error: unknown): "CART_CONVERTED" | "DUPLICATE_KEY" | null {
  const subject = uniqueViolationSubject(error);
  if (subject === null) {
    return null;
  }
  if (subject.includes("idempotencykey")) {
    return "DUPLICATE_KEY";
  }
  // The partial unique index on `orders.cart_id`: another order already took this cart.
  if (subject.includes("cart")) {
    return "CART_CONVERTED";
  }
  return null;
}

// ---- Transactions ----

async function begin(payload: Payload): Promise<number | string> {
  const transactionID = await payload.db.beginTransaction();
  if (transactionID === null) {
    throw new Error("The database adapter did not start a transaction");
  }
  return transactionID;
}

/**
 * Safe to call when the transaction is already gone: a failed Local API
 * call rolls its request's transaction back itself, and the adapter ignores
 * an id it no longer holds.
 */
async function rollback(payload: Payload, transactionID: number | string): Promise<void> {
  try {
    await payload.db.rollbackTransaction(transactionID);
  } catch {
    // Nothing more to undo; the caller reports the original failure.
  }
}

// ---- Queries ----

const ONE = { depth: 0, limit: 1, overrideAccess: true, pagination: false } as const;

async function findRow(payload: Payload, where: Where): Promise<OrderRow | null> {
  const found = await payload.find({ ...ONE, collection: "orders", where });
  return found.docs.at(0) ?? null;
}

const eventData = (orderId: number, event: OrderEvent) => ({
  order: orderId,
  type: event.type,
  from: event.from,
  to: event.to,
  actor: event.actor,
  reason: event.reason,
  // The moment the service recorded, so the first event and `placedAt` agree.
  createdAt: event.createdAt,
});

const stateWhere = (state: OrderState): Where[] => [
  { status: { equals: state.status } },
  state.pendingStep === null ? { pendingStep: { exists: false } } : { pendingStep: { equals: state.pendingStep } },
];

/** Why the cart could not be converted, in the order the memory adapter checks: the key first, then the cart. */
async function conversionFailure(
  payload: Payload,
  idempotencyKey: string,
  cartId: number | null,
): Promise<CreateOrderResult> {
  if (await findRow(payload, { idempotencyKey: { equals: idempotencyKey } })) {
    return { ok: false, reason: "DUPLICATE_KEY" };
  }
  if (cartId === null) {
    return { ok: false, reason: "CART_CONVERTED" };
  }
  const carts = await payload.find({ ...ONE, collection: "carts", where: { id: { equals: cartId } } });
  const cart = carts.docs.at(0);
  return { ok: false, reason: !cart || cart.status === "converted" ? "CART_CONVERTED" : "CART_CHANGED" };
}

export const payloadOrderRepository: OrderRepository = {
  async nextNumber() {
    const payload = await getPayload({ config });
    // The sequence was created ahead of this table (migration 20261205_120000_infra_conventions).
    const result = await payload.db.drizzle.execute(sql`select nextval('order_number_seq') as value`);
    // `nextval` is a bigint, which the driver returns as a string.
    const value = Number((result.rows.at(0) as { value?: unknown } | undefined)?.value);
    if (!Number.isSafeInteger(value)) {
      throw new Error("order_number_seq did not return a number");
    }
    return value;
  },

  async findByNumber(number) {
    const payload = await getPayload({ config });
    const row = await findRow(payload, { number: { equals: number } });
    return row ? toStoredOrder(row) : null;
  },

  async findByIdempotencyKey(key) {
    const payload = await getPayload({ config });
    const row = await findRow(payload, { idempotencyKey: { equals: key } });
    return row ? toStoredOrder(row) : null;
  },

  async createFromCart({ order, event, expectedCartVersion }) {
    const payload = await getPayload({ config });
    const cartId = cartRowId(order.cartId);
    if (cartId === null) {
      return conversionFailure(payload, order.idempotencyKey, null);
    }

    const transactionID = await begin(payload);
    const req = { transactionID };
    try {
      // 1. Take the cart, only while it is still the cart that was priced. One statement: the
      //    row lock makes a concurrent submit wait, then see `converted` and match nothing.
      const converted: { id: number } | null = await payload.db.updateOne({
        collection: "carts",
        data: {
          status: "converted",
          orderNumber: order.number,
          version: expectedCartVersion + 1,
          updatedAt: new Date().toISOString(),
        },
        options: { atomic: true },
        req,
        where: {
          and: [
            { id: { equals: cartId } },
            { status: { equals: "active" } },
            { version: { equals: expectedCartVersion } },
          ],
        },
      });
      if (!converted) {
        await rollback(payload, transactionID);
        return await conversionFailure(payload, order.idempotencyKey, cartId);
      }

      // 2. The order, as one snapshot row.
      const created = await payload.create({
        collection: "orders",
        data: {
          number: order.number,
          accessTokenHash: order.accessTokenHash,
          idempotencyKey: order.idempotencyKey,
          idempotencyRequestHash: order.idempotencyRequestHash,
          cart: cartId,
          status: order.status,
          pendingStep: order.pendingStep,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          storeMode: order.storeMode,
          contact: { ...order.contact },
          shippingAddress: { ...order.shippingAddress },
          locale: order.locale,
          subtotalMinor: order.subtotalMinor,
          wallDiscountMinor: order.wallDiscountMinor,
          promoDiscountMinor: order.promoDiscountMinor,
          shippingMinor: order.shippingMinor,
          shippingPending: order.shippingPending,
          codFeeMinor: order.codFeeMinor,
          taxMinor: order.taxMinor,
          totalMinor: order.totalMinor,
          currency: order.currency,
          lines: order.lines,
          wallGroups: order.wallGroups,
          customerNote: order.customerNote,
          placedAt: order.placedAt,
        },
        depth: 0,
        overrideAccess: true,
        req,
      });

      // 3. Its first event, in the same transaction (CLAUDE.md: every lifecycle change writes one).
      await payload.create({
        collection: "order-events",
        data: eventData(created.id, event),
        depth: 0,
        overrideAccess: true,
        req,
      });

      await payload.db.commitTransaction(transactionID);

      // The adapter's `commitTransaction` resolves even when COMMIT itself failed (it rolls back
      // quietly), so make sure the order is really there before anyone is told it was placed.
      // Throwing lets the customer's retry, with the same idempotency key, place it properly.
      if (!(await findRow(payload, { number: { equals: order.number } }))) {
        throw new Error("The order transaction did not commit");
      }
      return { ok: true };
    } catch (error) {
      await rollback(payload, transactionID);
      const reason = duplicateReason(error);
      if (reason) {
        return { ok: false, reason };
      }
      throw error;
    }
  },

  async applyTransition(number, expected, next, event) {
    const payload = await getPayload({ config });
    const transactionID = await begin(payload);
    const req = { transactionID };
    try {
      const moved: { id: number } | null = await payload.db.updateOne({
        collection: "orders",
        data: {
          status: next.status,
          pendingStep: next.pendingStep,
          updatedAt: new Date().toISOString(),
        },
        options: { atomic: true },
        req,
        where: { and: [{ number: { equals: number } }, ...stateWhere(expected)] },
      });
      if (!moved) {
        await rollback(payload, transactionID);
        return false;
      }

      await payload.create({
        collection: "order-events",
        data: eventData(moved.id, event),
        depth: 0,
        overrideAccess: true,
        req,
      });

      await payload.db.commitTransaction(transactionID);
      return true;
    } catch (error) {
      await rollback(payload, transactionID);
      throw error;
    }
  },

  async listEvents(number) {
    const payload = await getPayload({ config });
    const order = await findRow(payload, { number: { equals: number } });
    if (!order) {
      return [];
    }
    const events = await payload.find({
      collection: "order-events",
      depth: 0,
      overrideAccess: true,
      pagination: false,
      // Oldest first; the id breaks a tie between events recorded in the same millisecond.
      sort: ["createdAt", "id"],
      where: { order: { equals: order.id } },
    });
    return events.docs.map(toOrderEvent);
  },
};
