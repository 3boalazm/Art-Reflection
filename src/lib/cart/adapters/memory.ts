import type { CartRepository } from "../port";
import type { Cart } from "../types";

/**
 * Carts in process memory, for `DATA_BACKEND=memory` (local development,
 * the end-to-end suite) and unit tests. Kept on `globalThis` because Next
 * bundles pages and route handlers separately: a plain module variable
 * would give each bundle its own, empty store.
 */
type Row = { tokenHash: string; cart: Cart };

export function createMemoryCartRepository(store: Map<string, Row> = new Map()): CartRepository & {
  /** For the order adapter: converts a cart inside the same "transaction". */
  convert(cartId: string, expectedVersion: number, orderNumber: number): "ok" | "CART_CHANGED" | "CART_CONVERTED";
} {
  const clone = (cart: Cart): Cart => structuredClone(cart);
  let nextId = store.size + 1;

  return {
    async findByTokenHash(tokenHash) {
      const row = store.get(tokenHash);
      return row ? clone(row.cart) : null;
    },

    async create(tokenHash) {
      const cart: Cart = {
        id: `mem_${nextId}`,
        status: "active",
        version: 1,
        lines: [],
        groups: [],
        orderNumber: null,
        updatedAt: new Date().toISOString(),
      };
      nextId += 1;
      store.set(tokenHash, { tokenHash, cart });
      return clone(cart);
    },

    async save(cart, expectedVersion) {
      const row = Array.from(store.values()).find((item) => item.cart.id === cart.id);
      if (!row || row.cart.status !== "active" || row.cart.version !== expectedVersion) {
        return null;
      }
      row.cart = {
        ...row.cart,
        lines: structuredClone(cart.lines),
        groups: structuredClone(cart.groups),
        version: expectedVersion + 1,
        updatedAt: new Date().toISOString(),
      };
      return clone(row.cart);
    },

    convert(cartId, expectedVersion, orderNumber) {
      const row = Array.from(store.values()).find((item) => item.cart.id === cartId);
      if (!row || row.cart.status === "converted") {
        return "CART_CONVERTED";
      }
      if (row.cart.version !== expectedVersion) {
        return "CART_CHANGED";
      }
      row.cart = { ...row.cart, status: "converted", orderNumber, version: expectedVersion + 1 };
      return "ok";
    },
  };
}

export type MemoryCartRepository = ReturnType<typeof createMemoryCartRepository>;

const globalStore = globalThis as typeof globalThis & { __arMemoryCarts?: MemoryCartRepository };

export function sharedMemoryCartRepository(): MemoryCartRepository {
  globalStore.__arMemoryCarts ??= createMemoryCartRepository();
  return globalStore.__arMemoryCarts;
}
