import type { Cart } from "./types";

export interface CartRepository {
  findByTokenHash(tokenHash: string): Promise<Cart | null>;
  create(tokenHash: string): Promise<Cart>;
  /**
   * Writes `lines` and `groups` and bumps the version, but only while the
   * stored cart is still active at `expectedVersion`. Returns the saved cart,
   * or `null` when another request got there first.
   */
  save(cart: Cart, expectedVersion: number): Promise<Cart | null>;
}
