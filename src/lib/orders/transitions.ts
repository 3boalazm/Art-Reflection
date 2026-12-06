import type { OrderState, OrderStatus, PendingStep } from "./types";

/**
 * The order lifecycle as one table (06 §9 "Order"). Every status change
 * goes through `planTransition`; nothing writes a status field directly
 * (CLAUDE.md). The admin can use `allowedTransitions` to show only the
 * actions that are legal from where an order stands.
 */

type Key = OrderStatus | `pending:${PendingStep}`;

const key = (state: OrderState): Key =>
  state.status === "pending" && state.pendingStep ? `pending:${state.pendingStep}` : state.status;

const pending = (pendingStep: PendingStep): OrderState => ({ status: "pending", pendingStep });
const at = (status: Exclude<OrderStatus, "pending">): OrderState => ({ status, pendingStep: null });

const CANCELLED = at("cancelled");

const TRANSITIONS: Record<Key, OrderState[]> = {
  // A bare `pending` never exists (the CHECK pairs it with a step); listed so the map is total.
  pending: [],
  "pending:awaiting_payment": [at("confirmed"), CANCELLED],
  "pending:awaiting_transfer": [pending("awaiting_verification"), CANCELLED],
  "pending:awaiting_verification": [at("confirmed"), pending("awaiting_transfer"), CANCELLED],
  "pending:awaiting_confirmation": [at("confirmed"), CANCELLED],
  confirmed: [at("in_production"), CANCELLED],
  in_production: [at("ready_to_ship"), CANCELLED],
  ready_to_ship: [at("shipped"), CANCELLED],
  shipped: [at("delivered"), at("returned")],
  delivered: [at("completed"), at("returned")],
  completed: [],
  cancelled: [],
  returned: [],
};

export function allowedTransitions(from: OrderState): OrderState[] {
  return TRANSITIONS[key(from)];
}

export function isSameState(a: OrderState, b: OrderState): boolean {
  return a.status === b.status && a.pendingStep === b.pendingStep;
}

export function isWellFormed(state: OrderState): boolean {
  return (state.status === "pending") === (state.pendingStep !== null);
}

export type TransitionPlan =
  /** Write the new state and its event. */
  | { kind: "apply" }
  /** Someone already made this move: return the current state, write and queue nothing (06 §9 step 2). */
  | { kind: "noop" }
  | { kind: "illegal" };

export function planTransition(current: OrderState, next: OrderState): TransitionPlan {
  if (!isWellFormed(next)) {
    return { kind: "illegal" };
  }
  if (isSameState(current, next)) {
    return { kind: "noop" };
  }
  return allowedTransitions(current).some((state) => isSameState(state, next))
    ? { kind: "apply" }
    : { kind: "illegal" };
}

/** Where a new order starts. Preview mode has no payment step: staff confirm by phone (06 §9, COD row). */
export const INITIAL_REQUEST_STATE: OrderState = pending("awaiting_confirmation");
