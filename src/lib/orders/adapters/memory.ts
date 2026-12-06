import type { MemoryCartRepository } from "@/lib/cart/adapters/memory";
import { sharedMemoryCartRepository } from "@/lib/cart/adapters/memory";

import type { OrderRepository } from "../port";
import type { OrderEvent, StoredOrder } from "../types";

/**
 * Orders in process memory (see the cart's memory adapter for when and
 * why). It honours the same rules the database enforces with constraints:
 * one order per idempotency key, one order per cart, events append-only.
 */
const FIRST_ORDER_NUMBER = 100001;

export function createMemoryOrderRepository(carts: MemoryCartRepository): OrderRepository {
  const orders = new Map<number, StoredOrder>();
  const events = new Map<number, OrderEvent[]>();
  let sequence = FIRST_ORDER_NUMBER;

  const clone = <T>(value: T): T => structuredClone(value);

  return {
    async nextNumber() {
      const number = sequence;
      sequence += 1;
      return number;
    },

    async findByNumber(number) {
      const order = orders.get(number);
      return order ? clone(order) : null;
    },

    async findByIdempotencyKey(key) {
      const order = Array.from(orders.values()).find((item) => item.idempotencyKey === key);
      return order ? clone(order) : null;
    },

    async createFromCart({ order, event, expectedCartVersion }) {
      if (Array.from(orders.values()).some((item) => item.idempotencyKey === order.idempotencyKey)) {
        return { ok: false, reason: "DUPLICATE_KEY" };
      }
      const converted = carts.convert(order.cartId, expectedCartVersion, order.number);
      if (converted !== "ok") {
        return { ok: false, reason: converted };
      }
      orders.set(order.number, clone(order));
      events.set(order.number, [clone(event)]);
      return { ok: true };
    },

    async applyTransition(number, expected, next, event) {
      const order = orders.get(number);
      if (!order || order.status !== expected.status || order.pendingStep !== expected.pendingStep) {
        return false;
      }
      orders.set(number, { ...order, status: next.status, pendingStep: next.pendingStep });
      events.set(number, [...(events.get(number) ?? []), clone(event)]);
      return true;
    },

    async listEvents(number) {
      return clone(events.get(number) ?? []);
    },
  };
}

const globalStore = globalThis as typeof globalThis & { __arMemoryOrders?: OrderRepository };

export function sharedMemoryOrderRepository(): OrderRepository {
  globalStore.__arMemoryOrders ??= createMemoryOrderRepository(sharedMemoryCartRepository());
  return globalStore.__arMemoryOrders;
}
