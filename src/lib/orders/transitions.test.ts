import { describe, expect, it } from "vitest";

import { INITIAL_REQUEST_STATE, allowedTransitions, isWellFormed, planTransition } from "./transitions";
import { ORDER_STATUSES, PENDING_STEPS, type OrderState } from "./types";

const all: OrderState[] = [
  ...PENDING_STEPS.map((pendingStep) => ({ status: "pending" as const, pendingStep })),
  ...ORDER_STATUSES.filter((status) => status !== "pending").map((status) => ({ status, pendingStep: null })),
];

describe("order transitions (06 §9)", () => {
  it("starts an order request awaiting confirmation", () => {
    expect(INITIAL_REQUEST_STATE).toEqual({ status: "pending", pendingStep: "awaiting_confirmation" });
    expect(isWellFormed(INITIAL_REQUEST_STATE)).toBe(true);
  });

  it("lets staff confirm or cancel a request", () => {
    expect(planTransition(INITIAL_REQUEST_STATE, { status: "confirmed", pendingStep: null })).toEqual({ kind: "apply" });
    expect(planTransition(INITIAL_REQUEST_STATE, { status: "cancelled", pendingStep: null })).toEqual({ kind: "apply" });
  });

  it("walks the whole happy path one step at a time", () => {
    const path: OrderState[] = [
      INITIAL_REQUEST_STATE,
      { status: "confirmed", pendingStep: null },
      { status: "in_production", pendingStep: null },
      { status: "ready_to_ship", pendingStep: null },
      { status: "shipped", pendingStep: null },
      { status: "delivered", pendingStep: null },
      { status: "completed", pendingStep: null },
    ];
    for (let i = 1; i < path.length; i += 1) {
      expect(planTransition(path[i - 1]!, path[i]!), `${path[i - 1]!.status} → ${path[i]!.status}`).toEqual({
        kind: "apply",
      });
    }
  });

  it("refuses to skip a step or go backwards", () => {
    expect(planTransition(INITIAL_REQUEST_STATE, { status: "shipped", pendingStep: null }).kind).toBe("illegal");
    expect(planTransition({ status: "shipped", pendingStep: null }, { status: "confirmed", pendingStep: null }).kind).toBe(
      "illegal",
    );
    expect(planTransition({ status: "delivered", pendingStep: null }, INITIAL_REQUEST_STATE).kind).toBe("illegal");
  });

  it("treats a repeat of the same move as a no-op, not an error", () => {
    const confirmed: OrderState = { status: "confirmed", pendingStep: null };
    expect(planTransition(confirmed, confirmed)).toEqual({ kind: "noop" });
  });

  it("never leaves a terminal state", () => {
    for (const status of ["completed", "cancelled", "returned"] as const) {
      expect(allowedTransitions({ status, pendingStep: null })).toEqual([]);
    }
  });

  it("cannot cancel once shipped", () => {
    for (const status of ["shipped", "delivered"] as const) {
      expect(planTransition({ status, pendingStep: null }, { status: "cancelled", pendingStep: null }).kind).toBe("illegal");
    }
  });

  it("rejects a pending state without a step, and a step on a non-pending state", () => {
    expect(planTransition(INITIAL_REQUEST_STATE, { status: "pending", pendingStep: null }).kind).toBe("illegal");
    expect(
      planTransition(INITIAL_REQUEST_STATE, { status: "confirmed", pendingStep: "awaiting_payment" }).kind,
    ).toBe("illegal");
  });

  it("only ever targets well-formed states", () => {
    for (const from of all) {
      for (const to of allowedTransitions(from)) {
        expect(isWellFormed(to)).toBe(true);
      }
    }
  });
});
