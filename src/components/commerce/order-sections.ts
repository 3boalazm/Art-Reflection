import type { Order, OrderLine, OrderWallGroup } from "@/lib/orders/types";

/**
 * How the request page reads an `Order`: its pieces grouped the way they
 * were bought, and where the request stands. Pure and tested, because the
 * three steps are the page's honesty: a request is not a confirmed order,
 * and a confirmed order is not a paid one.
 */
export interface OrderWallSection {
  group: OrderWallGroup;
  lines: OrderLine[];
}

export interface OrderSections {
  singles: OrderLine[];
  walls: OrderWallSection[];
}

export function sectionOrder(order: Pick<Order, "lines" | "wallGroups">): OrderSections {
  const groupIds = new Set(order.wallGroups.map((group) => group.id));
  return {
    singles: order.lines.filter((line) => line.wallGroupId === null || !groupIds.has(line.wallGroupId)),
    walls: order.wallGroups.map((group) => ({
      group,
      lines: order.lines.filter((line) => line.wallGroupId === group.id),
    })),
  };
}

export const REQUEST_STEPS = ["received", "confirmed", "paid"] as const;
export type RequestStepId = (typeof REQUEST_STEPS)[number];
/** `current` is the furthest step reached; `done` came before it; `todo` has not happened. */
export type RequestStepState = "done" | "current" | "todo";

export interface RequestStep {
  id: RequestStepId;
  state: RequestStepState;
}

/**
 * Request received -> order confirmed -> paid. A request that exists has
 * been received. It counts as confirmed only once the store has moved it
 * past `pending`, and as paid only when the money has actually arrived.
 */
export function requestSteps(order: Pick<Order, "status" | "paymentStatus">): RequestStep[] {
  const reached: Record<RequestStepId, boolean> = {
    received: true,
    confirmed: order.status !== "pending" && order.status !== "cancelled",
    paid: order.paymentStatus === "paid" || order.paymentStatus === "collected",
  };
  const furthest = [...REQUEST_STEPS].reverse().find((id) => reached[id]) ?? "received";
  return REQUEST_STEPS.map((id) => ({
    id,
    state: id === furthest ? "current" : reached[id] ? "done" : "todo",
  }));
}

/** The `[number]` URL segment: digits only. Anything else is not an order page at all. */
export function parseOrderNumberParam(value: string): number | null {
  return /^\d{1,12}$/.test(value) ? Number(value) : null;
}
