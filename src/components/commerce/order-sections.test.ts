import { describe, expect, it } from "vitest";

import type { OrderLine, OrderWallGroup } from "@/lib/orders/types";

import { parseOrderNumberParam, requestSteps, sectionOrder } from "./order-sections";

const states = (order: Parameters<typeof requestSteps>[0]) =>
  Object.fromEntries(requestSteps(order).map((step) => [step.id, step.state]));

describe("requestSteps", () => {
  it("puts a new request at step one, with confirmation and payment not done", () => {
    expect(states({ status: "pending", paymentStatus: "unpaid" })).toEqual({
      received: "current",
      confirmed: "todo",
      paid: "todo",
    });
  });

  it("always lists the three steps in order", () => {
    expect(requestSteps({ status: "pending", paymentStatus: "unpaid" }).map((step) => step.id)).toEqual([
      "received",
      "confirmed",
      "paid",
    ]);
  });

  it("moves to confirmed once the store confirms, still unpaid", () => {
    expect(states({ status: "confirmed", paymentStatus: "unpaid" })).toEqual({
      received: "done",
      confirmed: "current",
      paid: "todo",
    });
    expect(states({ status: "in_production", paymentStatus: "pending" })).toEqual({
      received: "done",
      confirmed: "current",
      paid: "todo",
    });
  });

  it("shows paid only when the money has arrived", () => {
    expect(states({ status: "confirmed", paymentStatus: "paid" })).toEqual({
      received: "done",
      confirmed: "done",
      paid: "current",
    });
    expect(states({ status: "delivered", paymentStatus: "collected" }).paid).toBe("current");
    for (const paymentStatus of ["unpaid", "pending", "failed", "expired"] as const) {
      expect(states({ status: "confirmed", paymentStatus }).paid).toBe("todo");
    }
  });

  it("never calls a cancelled request confirmed", () => {
    expect(states({ status: "cancelled", paymentStatus: "unpaid" })).toEqual({
      received: "current",
      confirmed: "todo",
      paid: "todo",
    });
  });

  it("does not claim confirmation for a request that was paid while still pending", () => {
    expect(states({ status: "pending", paymentStatus: "paid" })).toEqual({
      received: "done",
      confirmed: "todo",
      paid: "current",
    });
  });
});

describe("sectionOrder", () => {
  const line = (lineNo: number, wallGroupId: string | null) => ({ lineNo, wallGroupId }) as OrderLine;
  const wall = (id: string) => ({ id, name: "Hall" }) as OrderWallGroup;

  it("separates single pieces from each wall's pieces", () => {
    const sections = sectionOrder({
      lines: [line(1, null), line(2, "g1"), line(3, "g1"), line(4, null)],
      wallGroups: [wall("g1")],
    });
    expect(sections.singles.map((item) => item.lineNo)).toEqual([1, 4]);
    expect(sections.walls[0]?.lines.map((item) => item.lineNo)).toEqual([2, 3]);
  });

  it("never drops a line whose wall is missing", () => {
    const sections = sectionOrder({ lines: [line(1, "gone")], wallGroups: [] });
    expect(sections.singles.map((item) => item.lineNo)).toEqual([1]);
  });
});

describe("parseOrderNumberParam", () => {
  it("accepts digits only", () => {
    expect(parseOrderNumberParam("100245")).toBe(100245);
    expect(parseOrderNumberParam("0")).toBe(0);
  });

  it.each(["", "abc", "10a", "-5", "1.5", "1e3", " 12", "١٢٣", "1234567890123"])("rejects %j", (value) => {
    expect(parseOrderNumberParam(value)).toBeNull();
  });
});
