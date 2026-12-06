import { randomUUID } from "node:crypto";

import config from "@payload-config";
import { sql } from "@payloadcms/db-postgres";
import { getPayload } from "payload";
import type { Payload } from "payload";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { payloadCartRepository as carts } from "@/lib/cart/adapters/payload";
import type { Cart } from "@/lib/cart/types";

import type { OrderEvent, OrderLine, OrderState, StoredOrder } from "../types";
import { payloadOrderRepository as orders, uniqueViolationSubject } from "./payload";

/**
 * The order adapter and the constraints behind it, against a real Postgres
 * database. Run with `pnpm test:integration` against a disposable database
 * only (CI: a `postgres:16` service, migrated first).
 *
 * Every cart and order this file creates carries one random prefix (token
 * hash, idempotency key), and only those rows are removed afterwards.
 */

const PREFIX = `it-order-${randomUUID()}`;
const LIKE_PREFIX = `${PREFIX}%`;
const newKey = (): string => `${PREFIX}-${randomUUID()}`;

let payload: Payload;

beforeAll(async () => {
  payload = await getPayload({ config });
});

afterAll(async () => {
  if (!payload) {
    return;
  }
  // `order_events` is append-only by trigger, so removing this file's own rows means switching
  // the trigger off for the length of one transaction. A failure rolls that back with the rest.
  await payload.db.drizzle.transaction(async (tx) => {
    await tx.execute(sql`alter table order_events disable trigger order_events_append_only`);
    await tx.execute(
      sql`delete from order_events where order_id in (select id from orders where idempotency_key like ${LIKE_PREFIX})`,
    );
    await tx.execute(sql`alter table order_events enable trigger order_events_append_only`);
    await tx.execute(sql`delete from orders where idempotency_key like ${LIKE_PREFIX}`);
    await tx.execute(sql`delete from carts where token_hash like ${LIKE_PREFIX}`);
  });
  await payload.destroy();
});

// ---- Fixtures ----

const line: OrderLine = {
  lineNo: 1,
  artworkSlug: "nile-at-dusk",
  artworkCode: "0101",
  title: { en: "Nile at Dusk", ar: "النيل عند الغروب" },
  sku: "AR-0101-A3-OAK-MW",
  config: { size: "A3", frame: "OAK", mount: "WHITE" },
  resolved: {
    sku: "AR-0101-A3-OAK-MW",
    config: { size: "A3", frame: "OAK", mount: "WHITE" },
    orientation: "landscape",
    print: { w: 420, h: 297 },
    board: { w: 594, h: 420 },
    sight: { w: 584, h: 410 },
    window: { w: 412, h: 289 },
    outer: { w: 634, h: 460 },
    faceWidthMm: 25,
    depthMm: 30,
    mountBorder: { x: 86, y: 60.5 },
    parcelClass: "M",
  },
  quantity: 2,
  unitPriceMinor: 228000,
  wallDiscountMinor: 0,
  lineTotalMinor: 456000,
  wallGroupId: null,
  parcelClass: "M",
};

const INITIAL: OrderState = { status: "pending", pendingStep: "awaiting_confirmation" };

/** A moment `offsetSeconds` after a fixed start, so events have distinct, ordered timestamps. */
const START = Date.now();
const at = (offsetSeconds: number): string => new Date(START + offsetSeconds * 1000).toISOString();

async function newCart(): Promise<Cart> {
  return carts.create(newKey());
}

async function buildOrder(cart: Cart, overrides: Partial<StoredOrder> = {}): Promise<StoredOrder> {
  return {
    number: await orders.nextNumber(),
    ...INITIAL,
    paymentMethod: "unset",
    paymentStatus: "unpaid",
    storeMode: "preview",
    contact: { name: "Integration Test", phoneE164: "+201000000000", email: null },
    shippingAddress: {
      governorateCode: "cairo",
      governorateName: { en: "Cairo", ar: "القاهرة" },
      zoneCode: "greater-cairo",
      city: "Cairo",
      street: "1 Test Street",
      building: "1",
      floor: null,
      apartment: "4",
      landmark: null,
    },
    locale: "ar",
    subtotalMinor: 456000,
    wallDiscountMinor: 0,
    promoDiscountMinor: 0,
    shippingMinor: 0,
    shippingPending: true,
    codFeeMinor: 0,
    taxMinor: 0,
    totalMinor: 456000,
    currency: "EGP",
    lines: [line],
    wallGroups: [],
    customerNote: null,
    placedAt: at(0),
    accessTokenHash: `hash-${randomUUID()}`,
    idempotencyKey: newKey(),
    idempotencyRequestHash: `request-${randomUUID()}`,
    cartId: cart.id,
    ...overrides,
  };
}

const firstEvent = (createdAt = at(0)): OrderEvent => ({
  type: "status",
  from: null,
  to: "pending:awaiting_confirmation",
  actor: { type: "customer" },
  reason: null,
  createdAt,
});

/** Places an order from a fresh cart and returns everything a test needs to poke at it. */
async function placed(): Promise<{ cart: Cart; order: StoredOrder }> {
  const cart = await newCart();
  const order = await buildOrder(cart);
  const result = await orders.createFromCart({ order, event: firstEvent(), expectedCartVersion: cart.version });
  expect(result).toEqual({ ok: true });
  return { cart, order };
}

async function cartRow(cart: Cart) {
  return payload.findByID({ id: Number(cart.id), collection: "carts", depth: 0, overrideAccess: true });
}

async function count(statement: ReturnType<typeof sql>): Promise<number> {
  const result = await payload.db.drizzle.execute(statement);
  return Number((result.rows.at(0) as { value?: unknown } | undefined)?.value);
}

const ordersWithKey = (key: string) =>
  count(sql`select count(*)::int as value from orders where idempotency_key = ${key}`);
const eventsOf = (number: number) =>
  count(
    sql`select count(*)::int as value from order_events where order_id in (select id from orders where number = ${number}::numeric)`,
  );

/** The SQLSTATE a statement was refused with, or "resolved" when it went through. */
async function refusal(statement: ReturnType<typeof sql>): Promise<string> {
  try {
    await payload.db.drizzle.execute(statement);
    return "resolved";
  } catch (error) {
    let current: unknown = error;
    for (let depth = 0; depth < 5 && typeof current === "object" && current !== null; depth += 1) {
      const { cause, code } = current as { cause?: unknown; code?: unknown };
      if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) {
        return code;
      }
      current = cause;
    }
    return "unknown";
  }
}

const CHECK_VIOLATION = "23514";
const UNIQUE_VIOLATION = "23505";
/** `restrict_violation`: what the append-only trigger raises. */
const APPEND_ONLY = "23001";

// ---- Tests ----

describe("payloadOrderRepository.nextNumber (real Postgres)", () => {
  it("hands out strictly increasing numbers from 100001", async () => {
    const first = await orders.nextNumber();
    const second = await orders.nextNumber();
    const third = await orders.nextNumber();

    expect(Number.isSafeInteger(first)).toBe(true);
    expect(first).toBeGreaterThanOrEqual(100001);
    expect(second).toBeGreaterThan(first);
    expect(third).toBeGreaterThan(second);
  });

  it("never hands the same number to two simultaneous callers", async () => {
    const numbers = await Promise.all(Array.from({ length: 8 }, () => orders.nextNumber()));
    expect(new Set(numbers).size).toBe(8);
  });
});

describe("payloadOrderRepository.createFromCart (real Postgres)", () => {
  it("writes the order, its first event and the cart's conversion together", async () => {
    const cart = await newCart();
    const saved = await carts.save({ ...cart, lines: [] }, cart.version);
    expect(saved?.version).toBe(2);
    const order = await buildOrder(cart, { customerNote: "Please call before delivery." });
    const event = firstEvent();

    const result = await orders.createFromCart({ order, event, expectedCartVersion: 2 });
    expect(result).toEqual({ ok: true });

    // The whole snapshot, server-only fields included, exactly as it was handed over.
    expect(await orders.findByNumber(order.number)).toEqual(order);
    expect(await orders.findByIdempotencyKey(order.idempotencyKey)).toEqual(order);
    expect(await orders.listEvents(order.number)).toEqual([event]);

    expect(await cartRow(cart)).toMatchObject({ status: "converted", orderNumber: order.number, version: 3 });
  });

  it("returns null for an order that does not exist", async () => {
    expect(await orders.findByNumber(99)).toBeNull();
    expect(await orders.findByIdempotencyKey(newKey())).toBeNull();
    expect(await orders.listEvents(99)).toEqual([]);
  });

  it("answers DUPLICATE_KEY for a reused idempotency key and writes nothing", async () => {
    const { order: first } = await placed();
    const otherCart = await newCart();
    const second = await buildOrder(otherCart, { idempotencyKey: first.idempotencyKey });

    const result = await orders.createFromCart({ order: second, event: firstEvent(), expectedCartVersion: 1 });

    expect(result).toEqual({ ok: false, reason: "DUPLICATE_KEY" });
    expect(await ordersWithKey(first.idempotencyKey)).toBe(1);
    expect(await orders.findByNumber(second.number)).toBeNull();
    // The transaction rolled back as a whole: the second cart is still an open cart.
    expect(await cartRow(otherCart)).toMatchObject({ status: "active", version: 1 });
    expect((await cartRow(otherCart)).orderNumber ?? null).toBeNull();
  });

  it("answers DUPLICATE_KEY when the same submit arrives twice for the same cart", async () => {
    const { cart, order } = await placed();
    const retry = await buildOrder(cart, { idempotencyKey: order.idempotencyKey });

    expect(await orders.createFromCart({ order: retry, event: firstEvent(), expectedCartVersion: 1 })).toEqual({
      ok: false,
      reason: "DUPLICATE_KEY",
    });
    expect(await orders.findByNumber(retry.number)).toBeNull();
  });

  it("answers CART_CONVERTED when the cart already became an order", async () => {
    const { cart, order } = await placed();
    const again = await buildOrder(cart);

    // Whatever version the caller believes in, the cart is gone.
    for (const expectedCartVersion of [1, 2]) {
      const result = await orders.createFromCart({ order: again, event: firstEvent(), expectedCartVersion });
      expect(result).toEqual({ ok: false, reason: "CART_CONVERTED" });
    }

    expect(await orders.findByNumber(again.number)).toBeNull();
    expect(await ordersWithKey(again.idempotencyKey)).toBe(0);
    expect(await cartRow(cart)).toMatchObject({ status: "converted", orderNumber: order.number, version: 2 });
  });

  it("answers CART_CONVERTED for a cart that does not exist", async () => {
    const cart = await newCart();
    const ghost = await buildOrder(cart, { cartId: "2147483000" });
    expect(await orders.createFromCart({ order: ghost, event: firstEvent(), expectedCartVersion: 1 })).toEqual({
      ok: false,
      reason: "CART_CONVERTED",
    });

    const fromMemory = await buildOrder(cart, { cartId: "mem_1" });
    expect(await orders.createFromCart({ order: fromMemory, event: firstEvent(), expectedCartVersion: 1 })).toEqual({
      ok: false,
      reason: "CART_CONVERTED",
    });
    expect(await ordersWithKey(ghost.idempotencyKey)).toBe(0);
    expect(await ordersWithKey(fromMemory.idempotencyKey)).toBe(0);
  });

  it("answers CART_CHANGED for a stale cart version and writes nothing", async () => {
    const cart = await newCart();
    // The customer changed the cart in another tab after this checkout priced it.
    const changed = await carts.save({ ...cart, lines: [] }, 1);
    expect(changed?.version).toBe(2);
    const order = await buildOrder(cart);

    const result = await orders.createFromCart({ order, event: firstEvent(), expectedCartVersion: 1 });

    expect(result).toEqual({ ok: false, reason: "CART_CHANGED" });
    expect(await orders.findByNumber(order.number)).toBeNull();
    expect(await orders.findByIdempotencyKey(order.idempotencyKey)).toBeNull();
    expect(await orders.listEvents(order.number)).toEqual([]);
    expect(await ordersWithKey(order.idempotencyKey)).toBe(0);
    expect(await cartRow(cart)).toMatchObject({ status: "active", version: 2 });
    expect((await cartRow(cart)).orderNumber ?? null).toBeNull();
  });

  it("turns one cart into exactly one order when two checkouts race", async () => {
    const cart = await newCart();
    const [one, two] = await Promise.all([buildOrder(cart), buildOrder(cart)]);

    const results = await Promise.all([
      orders.createFromCart({ order: one, event: firstEvent(), expectedCartVersion: 1 }),
      orders.createFromCart({ order: two, event: firstEvent(), expectedCartVersion: 1 }),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toEqual({ ok: false, reason: "CART_CONVERTED" });

    const winner = results[0]?.ok ? one : two;
    const loser = results[0]?.ok ? two : one;
    expect(await orders.findByNumber(winner.number)).toEqual(winner);
    expect(await orders.findByNumber(loser.number)).toBeNull();
    expect(await eventsOf(loser.number)).toBe(0);
    expect(await cartRow(cart)).toMatchObject({ status: "converted", orderNumber: winner.number, version: 2 });
  });

  it("rolls the cart back when the order itself is refused", async () => {
    const cart = await newCart();
    // A total that does not add up: Payload accepts it, the CHECK constraint does not.
    const order = await buildOrder(cart, { totalMinor: 456001 });

    await expect(
      orders.createFromCart({ order, event: firstEvent(), expectedCartVersion: 1 }),
    ).rejects.toThrow();

    expect(await orders.findByNumber(order.number)).toBeNull();
    expect(await cartRow(cart)).toMatchObject({ status: "active", version: 1 });
  });
});

describe("payloadOrderRepository.applyTransition (real Postgres)", () => {
  const confirmed: OrderState = { status: "confirmed", pendingStep: null };
  const inProduction: OrderState = { status: "in_production", pendingStep: null };

  const moved = (from: string, to: string, seconds: number): OrderEvent => ({
    type: "status",
    from,
    to,
    actor: { type: "staff" },
    reason: seconds === 1 ? "Confirmed by phone." : null,
    createdAt: at(seconds),
  });

  it("moves the order and appends the event, then refuses a stale move", async () => {
    const { order } = await placed();
    const confirm = moved("pending:awaiting_confirmation", "confirmed", 1);
    const produce = moved("confirmed", "in_production", 2);

    // From a pending step (the step is part of what is compared)...
    expect(await orders.applyTransition(order.number, INITIAL, confirmed, confirm)).toBe(true);
    expect(await orders.findByNumber(order.number)).toMatchObject(confirmed);

    // ...and from a status with no step.
    expect(await orders.applyTransition(order.number, confirmed, inProduction, produce)).toBe(true);
    expect(await orders.findByNumber(order.number)).toEqual({ ...order, ...inProduction });

    expect(await orders.listEvents(order.number)).toEqual([firstEvent(), confirm, produce]);

    // Someone still looking at the old state: nothing moves and no event is written.
    expect(await orders.applyTransition(order.number, INITIAL, confirmed, confirm)).toBe(false);
    expect(await orders.applyTransition(order.number, confirmed, inProduction, produce)).toBe(false);
    expect(await orders.findByNumber(order.number)).toMatchObject(inProduction);
    expect(await orders.listEvents(order.number)).toHaveLength(3);
  });

  it("compares the pending step, not only the status", async () => {
    const { order } = await placed();
    const wrongStep: OrderState = { status: "pending", pendingStep: "awaiting_payment" };

    expect(
      await orders.applyTransition(order.number, wrongStep, confirmed, moved("pending:awaiting_payment", "confirmed", 1)),
    ).toBe(false);
    // `pending` with no step never matches a real pending order either.
    expect(
      await orders.applyTransition(
        order.number,
        { status: "pending", pendingStep: null },
        confirmed,
        moved("pending", "confirmed", 1),
      ),
    ).toBe(false);

    expect(await orders.findByNumber(order.number)).toMatchObject(INITIAL);
    expect(await orders.listEvents(order.number)).toHaveLength(1);
  });

  it("returns false for an order that does not exist", async () => {
    expect(
      await orders.applyTransition(99, INITIAL, confirmed, moved("pending:awaiting_confirmation", "confirmed", 1)),
    ).toBe(false);
  });

  it("lets exactly one of two simultaneous moves win", async () => {
    const { order } = await placed();
    const cancelled: OrderState = { status: "cancelled", pendingStep: null };

    const results = await Promise.all([
      orders.applyTransition(order.number, INITIAL, confirmed, moved("pending:awaiting_confirmation", "confirmed", 1)),
      orders.applyTransition(order.number, INITIAL, cancelled, moved("pending:awaiting_confirmation", "cancelled", 1)),
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);
    // One event for the placement, one for the move that won, none for the one that lost.
    expect(await orders.listEvents(order.number)).toHaveLength(2);
    expect(await eventsOf(order.number)).toBe(2);
  });

  it("writes neither the status nor the event when the new state breaks a constraint", async () => {
    const { order } = await placed();
    // `confirmed` may not keep a pending step: the CHECK refuses, and the transaction with it.
    const illFormed = { status: "confirmed", pendingStep: "awaiting_payment" } as const;

    await expect(
      orders.applyTransition(order.number, INITIAL, illFormed, moved("pending:awaiting_confirmation", "confirmed", 1)),
    ).rejects.toThrow();

    expect(await orders.findByNumber(order.number)).toMatchObject(INITIAL);
    expect(await orders.listEvents(order.number)).toHaveLength(1);
  });
});

describe("order_events is append-only (real Postgres)", () => {
  it("refuses UPDATE and DELETE, in SQL and through Payload", async () => {
    const { order } = await placed();
    const orderId = sql`(select id from orders where number = ${order.number}::numeric)`;

    expect(await refusal(sql`update order_events set reason = 'rewritten' where order_id = ${orderId}`)).toBe(
      APPEND_ONLY,
    );
    expect(await refusal(sql`delete from order_events where order_id = ${orderId}`)).toBe(APPEND_ONLY);

    const orderRows = await payload.find({
      collection: "orders",
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { number: { equals: order.number } },
    });
    const events = await payload.find({
      collection: "order-events",
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { order: { equals: orderRows.docs.at(0)?.id } },
    });
    const eventId = events.docs.at(0)?.id as number;
    expect(eventId).toBeDefined();
    // Even server code that overrides access control cannot rewrite or remove history.
    await expect(
      payload.update({ id: eventId, collection: "order-events", data: { reason: "rewritten" }, overrideAccess: true }),
    ).rejects.toThrow();
    await expect(payload.delete({ id: eventId, collection: "order-events", overrideAccess: true })).rejects.toThrow();

    // Nor can the order be deleted out from under its history.
    expect(await refusal(sql`delete from orders where number = ${order.number}::numeric`)).not.toBe("resolved");

    expect(await orders.listEvents(order.number)).toEqual([firstEvent()]);
  });
});

describe("orders constraints (real Postgres)", () => {
  type Copy = {
    cartId?: number | null;
    key?: string;
    pendingStep?: string | null;
    shippingMinor?: number;
    status?: string;
    totalMinor?: number;
  };

  /**
   * Inserts a copy of `template` with a new number and key, changing only
   * what the test names. With no changes it is a valid row (the first test
   * proves that), so each refusal below is down to the one thing changed.
   */
  async function insertCopy(template: StoredOrder, changes: Copy = {}): Promise<string> {
    const number = await orders.nextNumber();
    const key = changes.key ?? newKey();
    const status = changes.status ?? template.status;
    const pendingStep = changes.pendingStep === undefined ? template.pendingStep : changes.pendingStep;
    const shippingMinor = changes.shippingMinor ?? template.shippingMinor;
    const totalMinor = changes.totalMinor ?? template.totalMinor;
    const cartId = changes.cartId ?? null;

    return refusal(sql`
      insert into orders (
        number, access_token_hash, idempotency_key, idempotency_request_hash, cart_id,
        status, pending_step, payment_method, payment_status, store_mode,
        contact, shipping_address, locale,
        subtotal_minor, wall_discount_minor, promo_discount_minor, shipping_minor, shipping_pending,
        cod_fee_minor, tax_minor, total_minor, currency, lines, wall_groups, customer_note, placed_at
      )
      select
        ${number}::numeric, access_token_hash, ${key}::varchar, idempotency_request_hash, ${cartId}::integer,
        ${status}::varchar, ${pendingStep}::varchar, payment_method, payment_status, store_mode,
        contact, shipping_address, locale,
        subtotal_minor, wall_discount_minor, promo_discount_minor, ${shippingMinor}::numeric, shipping_pending,
        cod_fee_minor, tax_minor, ${totalMinor}::numeric, currency, lines, wall_groups, customer_note, placed_at
      from orders
      where number = ${template.number}::numeric
    `);
  }

  it("accepts a well-formed row", async () => {
    const { order } = await placed();
    const key = newKey();

    expect(await insertCopy(order, { key })).toBe("resolved");
    expect(await ordersWithKey(key)).toBe(1);
  });

  it("refuses a status outside the list", async () => {
    const { order } = await placed();
    expect(await insertCopy(order, { status: "paid", pendingStep: null })).toBe(CHECK_VIOLATION);
    expect(await insertCopy(order, { pendingStep: "awaiting_stock" })).toBe(CHECK_VIOLATION);
  });

  it("refuses pending without a step, and a step on any other status", async () => {
    const { order } = await placed();
    expect(await insertCopy(order, { status: "pending", pendingStep: null })).toBe(CHECK_VIOLATION);
    expect(await insertCopy(order, { status: "confirmed", pendingStep: "awaiting_confirmation" })).toBe(
      CHECK_VIOLATION,
    );
    expect(await insertCopy(order, { status: "confirmed", pendingStep: null })).toBe("resolved");
  });

  it("refuses a total that does not add up, and a negative amount", async () => {
    const { order } = await placed();
    expect(await insertCopy(order, { totalMinor: order.totalMinor + 1 })).toBe(CHECK_VIOLATION);
    // Adds up (456000 - 100), but delivery cannot cost less than nothing.
    expect(await insertCopy(order, { shippingMinor: -100, totalMinor: order.totalMinor - 100 })).toBe(
      CHECK_VIOLATION,
    );
    // Delivery added and the total with it: fine.
    expect(await insertCopy(order, { shippingMinor: 12000, totalMinor: order.totalMinor + 12000 })).toBe("resolved");
  });

  it("refuses a second order for the same cart, and a reused key or number", async () => {
    const { cart, order } = await placed();

    expect(await insertCopy(order, { cartId: Number(cart.id) })).toBe(UNIQUE_VIOLATION);
    expect(await insertCopy(order, { key: order.idempotencyKey })).toBe(UNIQUE_VIOLATION);
    expect(
      await refusal(
        sql`update orders set number = ${order.number}::numeric where idempotency_key like ${LIKE_PREFIX} and number <> ${order.number}::numeric`,
      ),
    ).toBe(UNIQUE_VIOLATION);
  });
});

describe("uniqueViolationSubject", () => {
  it("reads Postgres errors and Payload's wrapped ones, and ignores everything else", () => {
    const fromPostgres = {
      code: "23505",
      constraint: "orders_idempotency_key_idx",
      detail: "Key (idempotency_key)=(abc) already exists.",
    };
    expect(uniqueViolationSubject(fromPostgres)).toContain("idempotencykey");
    expect(uniqueViolationSubject(new Error("query failed", { cause: fromPostgres }))).toContain("idempotencykey");

    const fromPayload = {
      name: "ValidationError",
      data: { errors: [{ message: "Value must be unique", path: "cart_id", tableName: "orders" }] },
    };
    expect(uniqueViolationSubject(fromPayload)).toContain("cart");

    // A field that failed validation is not a unique violation, whatever its name.
    const invalidField = {
      name: "ValidationError",
      data: { errors: [{ message: "This field is required.", path: "idempotencyKey" }] },
    };
    expect(uniqueViolationSubject(invalidField)).toBeNull();
    expect(uniqueViolationSubject({ code: "23514", constraint: "orders_total_check" })).toBeNull();
    expect(uniqueViolationSubject(new Error("connection lost"))).toBeNull();
    expect(uniqueViolationSubject(null)).toBeNull();
  });
});
