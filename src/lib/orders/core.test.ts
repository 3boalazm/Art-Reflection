import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/errors";
import { createMemoryCartRepository } from "@/lib/cart/adapters/memory";
import { createCartCore } from "@/lib/cart/core";
import { memoryCatalogRepository } from "@/lib/catalog/adapters/memory";
import { CheckoutInputSchema } from "@/lib/checkout/schema";
import { hashToken, sha256Hex } from "@/lib/security/tokens";
import { WALL_LIMITS, anchorGroup, createWall, generateLayout, type WallDesign } from "@/lib/walls";

import { createMemoryOrderRepository } from "./adapters/memory";
import { createOrderCore } from "./core";

function setup() {
  let ids = 0;
  let tokens = 0;
  const carts = createMemoryCartRepository();
  const orders = createMemoryOrderRepository(carts);
  const shared = {
    loadSnapshot: () => memoryCatalogRepository.loadSnapshot(),
    newToken: () => `token-${(tokens += 1)}`,
    hashToken,
    now: () => "2026-12-06T10:00:00.000Z",
  };
  const cart = createCartCore({ ...shared, carts, newId: () => `id${(ids += 1)}` });
  const order = createOrderCore({ ...shared, carts, orders, hashRequest: sha256Hex });
  return { cart, order, orders, carts };
}

const A3_OAK_MOUNT = { size: "A3", frame: "OAK", mount: "WHITE" };

const checkout = (overrides: Record<string, unknown> = {}) =>
  CheckoutInputSchema.parse({
    idempotencyKey: "3f2b8c1e-7a44-4c59-9d2e-0b6f1a2c3d4e",
    expectedTotalMinor: 190000,
    locale: "en",
    contact: { name: "Test Buyer", phone: "01001234567", email: "" },
    address: { governorate: "EG-C", city: "Nasr City", street: "12 Example Street", building: "7" },
    ...overrides,
  });

async function expectApiError(promise: Promise<unknown>, code: string): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe(code);
    return error as ApiError;
  }
  throw new Error(`expected ${code}, but the call succeeded`);
}

/** Three A3 oak pieces with a white mount, laid out as the trio template and hung on a living-room wall. */
function trioDesign(): WallDesign {
  const wall = createWall({ widthMm: 4000, heightMm: 2800 });
  const slugs = ["doorway-to-the-sky", "warm-forms", "sandstone-alley"];
  const group = generateLayout(
    "trio",
    slugs.map((slug) => ({ id: slug, outer: { w: 460, h: 634 } })),
    { gapMm: WALL_LIMITS.defaultGapMm },
  );
  const placed = anchorGroup(group, wall);
  return {
    schemaVersion: 1,
    wall,
    layout: { template: "trio", gapMm: WALL_LIMITS.defaultGapMm, mode: "template" },
    items: placed.map((item) => ({
      id: item.id,
      artworkSlug: item.id,
      config: A3_OAK_MOUNT,
      xMm: item.xMm,
      yMm: item.yMm,
    })),
  };
}

describe("cart", () => {
  it("creates a cart on the first add and prices it on the server", async () => {
    const { cart } = setup();
    const added = await cart.addLine(null, { artworkSlug: "warm-forms", config: A3_OAK_MOUNT, quantity: 1 });
    expect(added.newToken).toBe("token-1");
    expect(added.view.count).toBe(1);
    expect(added.view.lines[0]?.unitPriceMinor).toBe(190000);
    expect(added.view.lines[0]?.sku).toBe("AR-0103-A3-OAK-MW");
    expect(added.view.totals.totalMinor).toBe(190000);
    // Preview store: delivery is never priced.
    expect(added.view.totals.shippingMinor).toBeNull();
    expect(added.view.mode).toBe("preview");
  });

  it("merges the same work and configuration into one line", async () => {
    const { cart } = setup();
    const first = await cart.addLine(null, { artworkSlug: "warm-forms", config: A3_OAK_MOUNT, quantity: 1 });
    const second = await cart.addLine(first.newToken, { artworkSlug: "warm-forms", config: A3_OAK_MOUNT, quantity: 2 });
    expect(second.newToken).toBeNull();
    expect(second.view.lines).toHaveLength(1);
    expect(second.view.lines[0]?.quantity).toBe(3);
    expect(second.view.totals.totalMinor).toBe(570000);
  });

  it("changes quantity and removes a line", async () => {
    const { cart } = setup();
    const added = await cart.addLine(null, { artworkSlug: "warm-forms", config: A3_OAK_MOUNT, quantity: 1 });
    const lineId = added.view.lines[0]!.id;
    const changed = await cart.setQuantity(added.newToken, lineId, 4);
    expect(changed.view.totals.totalMinor).toBe(760000);
    const removed = await cart.removeLine(added.newToken, lineId);
    expect(removed.view.empty).toBe(true);
  });

  it("refuses an unknown work, an impossible configuration and a bad quantity", async () => {
    const { cart } = setup();
    await expectApiError(
      cart.addLine(null, { artworkSlug: "no-such-work", config: A3_OAK_MOUNT, quantity: 1 }),
      "PIECE_UNAVAILABLE",
    );
    await expectApiError(
      cart.addLine(null, { artworkSlug: "warm-forms", config: { size: "A3", frame: null, mount: "WHITE" }, quantity: 1 }),
      "VALIDATION_FAILED",
    );
    await expectApiError(
      cart.addLine(null, { artworkSlug: "warm-forms", config: A3_OAK_MOUNT, quantity: 11 }),
      "VALIDATION_FAILED",
    );
  });

  it("cannot read or change another visitor's cart", async () => {
    const { cart } = setup();
    const mine = await cart.addLine(null, { artworkSlug: "warm-forms", config: A3_OAK_MOUNT, quantity: 1 });
    const theirs = await cart.view("someone-elses-token");
    expect(theirs.empty).toBe(true);
    await expectApiError(cart.removeLine("someone-elses-token", mine.view.lines[0]!.id), "NOT_FOUND");
  });

  it("adds a composed wall as one discounted group", async () => {
    const { cart } = setup();
    const single = await cart.addLine(null, { artworkSlug: "alpine-lake", config: A3_OAK_MOUNT, quantity: 1 });
    const withWall = await cart.addWall(single.newToken, { name: "Living room trio", design: trioDesign() });
    const group = withWall.view.groups[0]!;
    expect(group.framedPieces).toBe(3);
    expect(group.discountBps).toBe(500);
    // doorway-to-the-sky is a signature-tier work (x1.2 = 2,280); the other two are standard (1,900 each).
    expect(group.subtotalMinor).toBe(228000 + 190000 + 190000);
    expect(group.discountMinor).toBe(30400);
    expect(withWall.view.lines.filter((line) => line.groupId === group.id)).toHaveLength(3);
    expect(withWall.view.totals.wallDiscountMinor).toBe(30400);
  });

  it("refuses a wall with overlapping pieces and says which", async () => {
    const { cart } = setup();
    const design = trioDesign();
    design.items[1]!.xMm = design.items[0]!.xMm + 10;
    const error = await expectApiError(cart.addWall(null, { name: "Broken", design }), "WALL_INVALID");
    const issues = error.extra.issues as { code: string }[];
    expect(issues.some((issue) => issue.code === "OVERLAP")).toBe(true);
  });

  it("refuses a wall containing a work that is not in the catalog", async () => {
    const { cart } = setup();
    const design = trioDesign();
    design.items[0]!.artworkSlug = "no-such-work";
    const error = await expectApiError(cart.addWall(null, { name: "Broken", design }), "WALL_INVALID");
    expect((error.extra.issues as { code: string }[])[0]?.code).toBe("UNAVAILABLE");
  });
});

describe("placing an order", () => {
  async function cartWithOne() {
    const context = setup();
    const added = await context.cart.addLine(null, { artworkSlug: "warm-forms", config: A3_OAK_MOUNT, quantity: 1 });
    return { ...context, token: added.newToken! };
  }

  it("records an order request: pending confirmation, unpaid, no payment method, delivery pending", async () => {
    const { order, token, orders } = await cartWithOne();
    const placed = await order.placeOrder(token, checkout());
    expect(placed.replayed).toBe(false);
    expect(placed.order.number).toBe(100001);
    expect(placed.order.status).toBe("pending");
    expect(placed.order.pendingStep).toBe("awaiting_confirmation");
    expect(placed.order.paymentStatus).toBe("unpaid");
    expect(placed.order.paymentMethod).toBe("unset");
    expect(placed.order.storeMode).toBe("preview");
    expect(placed.order.shippingPending).toBe(true);
    expect(placed.order.shippingMinor).toBe(0);
    expect(placed.order.totalMinor).toBe(190000);
    expect(placed.order.contact.phoneE164).toBe("+201001234567");
    expect(placed.order.shippingAddress.zoneCode).toBe("greater-cairo");
    expect(placed.order.lines[0]).toMatchObject({ sku: "AR-0103-A3-OAK-MW", unitPriceMinor: 190000, lineNo: 1 });

    const events = await orders.listEvents(100001);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ from: null, to: "pending:awaiting_confirmation" });
  });

  it("never exposes server-only fields on the public order", async () => {
    const { order, token } = await cartWithOne();
    const placed = await order.placeOrder(token, checkout());
    for (const key of ["accessTokenHash", "idempotencyKey", "idempotencyRequestHash", "cartId"]) {
      expect(placed.order).not.toHaveProperty(key);
    }
    expect(placed.accessToken).toBeTruthy();
  });

  it("satisfies the totals identity the database CHECK enforces", async () => {
    const { order, token } = await cartWithOne();
    const { order: o } = await order.placeOrder(token, checkout());
    expect(o.totalMinor).toBe(
      o.subtotalMinor - o.wallDiscountMinor - o.promoDiscountMinor + o.shippingMinor + o.codFeeMinor,
    );
    for (const line of o.lines) {
      expect(line.lineTotalMinor).toBe(line.unitPriceMinor * line.quantity - line.wallDiscountMinor);
    }
  });

  it("answers PRICE_CHANGED with the fresh cart when the total the customer saw is not the server's", async () => {
    const { order, token, orders } = await cartWithOne();
    const error = await expectApiError(order.placeOrder(token, checkout({ expectedTotalMinor: 1 })), "PRICE_CHANGED");
    expect((error.extra.cart as { totals: { totalMinor: number } }).totals.totalMinor).toBe(190000);
    expect(await orders.findByNumber(100001)).toBeNull();
  });

  it("replays the same order for a retry with the same key and body", async () => {
    const { order, token } = await cartWithOne();
    const first = await order.placeOrder(token, checkout());
    const again = await order.placeOrder(token, checkout());
    expect(again.replayed).toBe(true);
    expect(again.order.number).toBe(first.order.number);
    expect(again.accessToken).toBeNull();
  });

  it("refuses the same key with a different body", async () => {
    const { order, token } = await cartWithOne();
    await order.placeOrder(token, checkout());
    const error = await expectApiError(
      order.placeOrder(token, checkout({ contact: { name: "Someone Else", phone: "01001234567", email: "" } })),
      "IDEMPOTENCY_KEY_REUSED",
    );
    expect(error.extra.orderNumber).toBe(100001);
  });

  it("turns a cart into exactly one order, whatever key is used next", async () => {
    const { order, token, cart } = await cartWithOne();
    await order.placeOrder(token, checkout());
    const error = await expectApiError(
      order.placeOrder(token, checkout({ idempotencyKey: "11111111-2222-4333-8444-555555555555" })),
      "CART_ALREADY_ORDERED",
    );
    expect(error.extra.orderNumber).toBe(100001);
    // The visitor's next view is a new, empty cart.
    expect((await cart.view(token)).empty).toBe(true);
  });

  it("refuses an empty or missing cart", async () => {
    const { order } = setup();
    await expectApiError(order.placeOrder(null, checkout()), "CART_EMPTY");
    await expectApiError(order.placeOrder("unknown-token", checkout()), "CART_EMPTY");
  });

  it("snapshots a wall group and its discount onto the order", async () => {
    const { cart, order } = setup();
    const withWall = await cart.addWall(null, { name: "Living room trio", design: trioDesign() });
    const total = withWall.view.totals.totalMinor;
    const placed = await order.placeOrder(withWall.newToken, checkout({ expectedTotalMinor: total }));
    expect(placed.order.wallGroups).toHaveLength(1);
    expect(placed.order.wallGroups[0]).toMatchObject({
      name: "Living room trio",
      discountBps: 500,
      discountMinor: 30400,
    });
    expect(placed.order.lines.every((line) => line.wallGroupId === placed.order.wallGroups[0]!.id)).toBe(true);
    expect(placed.order.lines.reduce((sum, line) => sum + line.wallDiscountMinor, 0)).toBe(30400);
  });
});

describe("order transitions through the service", () => {
  it("applies a legal move with its event, and treats a repeat as a no-op", async () => {
    const context = setup();
    const added = await context.cart.addLine(null, { artworkSlug: "warm-forms", config: A3_OAK_MOUNT, quantity: 1 });
    await context.order.placeOrder(added.newToken, checkout());

    const confirmed = { status: "confirmed" as const, pendingStep: null };
    expect(await context.order.transition(100001, confirmed, { type: "staff" })).toEqual({
      changed: true,
      state: confirmed,
    });
    expect(await context.order.transition(100001, confirmed, { type: "staff" })).toEqual({
      changed: false,
      state: confirmed,
    });

    const events = await context.orders.listEvents(100001);
    expect(events.map((event) => event.to)).toEqual(["pending:awaiting_confirmation", "confirmed"]);
  });

  it("refuses an illegal move and writes nothing", async () => {
    const context = setup();
    const added = await context.cart.addLine(null, { artworkSlug: "warm-forms", config: A3_OAK_MOUNT, quantity: 1 });
    await context.order.placeOrder(added.newToken, checkout());
    await expectApiError(
      context.order.transition(100001, { status: "shipped", pendingStep: null }, { type: "staff" }),
      "VALIDATION_FAILED",
    );
    expect(await context.orders.listEvents(100001)).toHaveLength(1);
  });
});
