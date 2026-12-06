import type { OrderEvent, OrderState, StoredOrder } from "./types";

export type CreateOrderResult =
  | { ok: true }
  /** The cart moved or was already ordered between the quote and the write. */
  | { ok: false; reason: "CART_CHANGED" | "CART_CONVERTED" | "DUPLICATE_KEY" };

export interface OrderRepository {
  /** The next value of the order-number sequence (starts at 100001; gaps are fine, 06 §7). */
  nextNumber(): Promise<number>;
  findByNumber(number: number): Promise<StoredOrder | null>;
  findByIdempotencyKey(key: string): Promise<StoredOrder | null>;
  /**
   * One atomic write (08 §5): insert the order and its first event, and mark
   * the cart converted, only while that cart is still active at
   * `expectedCartVersion`. A cart converts into exactly one order.
   */
  createFromCart(input: {
    order: StoredOrder;
    event: OrderEvent;
    expectedCartVersion: number;
  }): Promise<CreateOrderResult>;
  /**
   * Moves the order to `next` and appends `event` in one write, only while it
   * is still at `expected`. Returns false when it had already moved.
   */
  applyTransition(number: number, expected: OrderState, next: OrderState, event: OrderEvent): Promise<boolean>;
  listEvents(number: number): Promise<OrderEvent[]>;
}
