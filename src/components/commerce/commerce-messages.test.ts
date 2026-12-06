import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";

import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

import { cartProblemKey, unavailableReason } from "./cart-sections";
import { CHECKOUT_FIELDS, errorMessageKey } from "./checkout-form";
import { REQUEST_STEPS } from "./order-sections";

/**
 * The cart, checkout and request pages pick some messages by a computed
 * key. These tests keep every key the code can compute present in both
 * languages, and keep the copy to the store's promise: a request is not a
 * confirmed order and nothing is paid.
 */
const ARABIC_INDIC_DIGIT = /[٠-٩۰-۹]/;

const lookup = (messages: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], messages);

function expectInBoth(path: string) {
  expect(typeof lookup(en, path), `en ${path}`).toBe("string");
  expect(typeof lookup(ar, path), `ar ${path}`).toBe("string");
}

describe("computed message keys exist in both languages", () => {
  it("cart problems", () => {
    const codes = ["NETWORK", "CART_CHANGED", "NOT_FOUND", "CART_LIMIT", "RATE_LIMITED", "VALIDATION_FAILED", "INTERNAL"];
    for (const code of codes) {
      expectInBoth(`cart.problems.${cartProblemKey({ code })}`);
    }
  });

  it("reasons a piece is unavailable", () => {
    const errors = [
      "UNAVAILABLE",
      "SIZE_NOT_AVAILABLE",
      "MOUNT_REQUIRES_FRAME",
      "FRAME_INACTIVE",
      "MOUNT_INACTIVE",
      "OVERSIZE",
      "NO_PRICE_RULE",
      "UNKNOWN_TIER",
      "INVALID_QUANTITY",
      null,
    ];
    for (const error of errors) {
      expectInBoth(`cart.unavailable.${unavailableReason(error)}`);
    }
  });

  it("checkout field errors", () => {
    const codes = [
      "REQUIRED",
      "TOO_LONG",
      "INVALID_PHONE",
      "INVALID_EMAIL",
      "INVALID_GOVERNORATE",
      "INVALID_FORMAT",
      "UNKNOWN_FIELD",
    ];
    for (const field of CHECKOUT_FIELDS) {
      for (const code of codes) {
        expectInBoth(`checkout.errors.${errorMessageKey(field, code)}`);
      }
    }
  });

  it("request steps, their states and their descriptions", () => {
    for (const id of REQUEST_STEPS) {
      expectInBoth(`order.steps.${id}`);
    }
    for (const key of ["done", "current", "todo", "receivedBody", "confirmedTodo", "confirmedDone", "paidTodo", "paidDone"]) {
      expectInBoth(`order.steps.${key}`);
    }
  });
});

describe("Arabic plurals in the cart and checkout", () => {
  const t = createTranslator({ locale: "ar", messages: ar });
  const counts = [0, 1, 2, 3, 10, 11, 26, 100, 103];

  it("has a form for every count and never prints an Arabic-Indic digit", () => {
    for (const count of counts) {
      const countText = String(count);
      const lines = [
        t("cart.count", { count, countText }),
        t("cart.wallMeta", { count, countText, size: "300 × 250 سم" }),
        t("cart.removeWallQuestion", { count, countText }),
        t("checkout.errors.summaryTitle", { count, countText }),
      ];
      for (const line of lines) {
        expect(line.length).toBeGreaterThan(0);
        expect(ARABIC_INDIC_DIGIT.test(line)).toBe(false);
      }
    }
  });

  it("reads one, two and a few pieces naturally", () => {
    expect(t("cart.count", { count: 1, countText: "1" })).toBe("قطعة واحدة");
    expect(t("cart.count", { count: 2, countText: "2" })).toBe("قطعتان");
    expect(t("cart.count", { count: 3, countText: "3" })).toBe("3 قطع");
    expect(t("cart.count", { count: 11, countText: "11" })).toBe("11 قطعة");
  });
});

describe("honest commerce", () => {
  const strings = (node: unknown): string[] =>
    typeof node === "string" ? [node] : Object.values(node as Record<string, unknown>).flatMap(strings);

  it("never offers a way to pay or claims a confirmed order in the cart and checkout", () => {
    const copy = [...strings(en.cart), ...strings(en.checkout)].join("\n").toLowerCase();
    for (const phrase of ["pay now", "order confirmed", "order placed", "card number", "free delivery", "free shipping"]) {
      expect(copy.includes(phrase), phrase).toBe(false);
    }
  });

  it("tells the customer, on the request page, that nothing is confirmed or paid yet", () => {
    expect(en.order.receivedLede).toMatch(/not a confirmed order/i);
    expect(en.order.receivedLede).toMatch(/nothing has been paid/i);
    expect(ar.order.receivedLede).toContain("ليس طلبًا مؤكدًا");
    expect(ar.order.receivedLede).toContain("لم يُدفع");
  });

  it("uses no exclamation marks or emoji in any of the three namespaces", () => {
    const all = [en.cart, en.checkout, en.order, ar.cart, ar.checkout, ar.order].flatMap(strings).join("\n");
    expect(all).not.toMatch(/[!\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });
});
