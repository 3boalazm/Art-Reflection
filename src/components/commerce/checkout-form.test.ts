import { describe, expect, it } from "vitest";

import { CheckoutInputSchema } from "@/lib/checkout/schema";

import {
  CHECKOUT_FIELDS,
  EMPTY_CHECKOUT_VALUES,
  buildCheckoutBody,
  createKeyKeeper,
  errorMessageKey,
  fieldDomId,
  fieldsWithErrors,
  mapFieldErrors,
  newUuid,
  requestSignature,
  sortedGovernorates,
  submitProblem,
  validateCheckout,
  validateField,
  type CheckoutValues,
  type RequestMeta,
} from "./checkout-form";

const META: RequestMeta = {
  locale: "en",
  expectedTotalMinor: 230000,
  idempotencyKey: "7b0e3f0e-6c1c-4e0b-9a51-0d4f6b6f2a10",
};

const FILLED: CheckoutValues = {
  ...EMPTY_CHECKOUT_VALUES,
  "contact.name": "Test Customer",
  "contact.phone": "010 0000 0000",
  "address.governorate": "EG-C",
  "address.city": "Maadi",
  "address.street": "Road 9",
  "address.building": "12",
};

describe("buildCheckoutBody", () => {
  it("sends what was typed, leaves empty optional fields out and passes the server's schema", () => {
    const body = buildCheckoutBody(FILLED, META);
    expect(JSON.parse(JSON.stringify(body))).toEqual({
      idempotencyKey: META.idempotencyKey,
      expectedTotalMinor: 230000,
      locale: "en",
      contact: { name: "Test Customer", phone: "010 0000 0000" },
      address: { governorate: "EG-C", city: "Maadi", street: "Road 9", building: "12" },
    });
    expect(CheckoutInputSchema.safeParse(JSON.parse(JSON.stringify(body))).success).toBe(true);
  });

  it("carries no amount other than the total the customer saw", () => {
    const body = buildCheckoutBody({ ...FILLED, note: "Ring twice" }, META);
    expect(Object.keys(body).sort()).toEqual(
      ["address", "contact", "expectedTotalMinor", "idempotencyKey", "locale", "note"].sort(),
    );
  });
});

describe("validateCheckout", () => {
  it("accepts a filled form", () => {
    expect(validateCheckout(FILLED, META).ok).toBe(true);
  });

  it("accepts a mobile number typed with Arabic-Indic digits", () => {
    expect(validateCheckout({ ...FILLED, "contact.phone": "٠١٠ ٠٠٠٠ ٠٠٠٠" }, META).ok).toBe(true);
  });

  it("names every empty required field, and no optional one", () => {
    const result = validateCheckout(EMPTY_CHECKOUT_VALUES, META);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.other).toBe(false);
      expect(fieldsWithErrors(result.errors)).toEqual([
        "contact.name",
        "contact.phone",
        "address.governorate",
        "address.city",
        "address.street",
        "address.building",
      ]);
      expect(result.errors["contact.phone"]).toBe("REQUIRED");
    }
  });

  it("reports a wrong phone and a wrong email by their own codes", () => {
    const result = validateCheckout({ ...FILLED, "contact.phone": "12345", "contact.email": "not-an-email" }, META);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual({ "contact.phone": "INVALID_PHONE", "contact.email": "INVALID_EMAIL" });
    }
  });

  it("flags an envelope problem as something the form can't fix", () => {
    const result = validateCheckout(FILLED, { ...META, idempotencyKey: "not-a-uuid" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.other).toBe(true);
      expect(fieldsWithErrors(result.errors)).toEqual([]);
    }
  });
});

describe("validateField", () => {
  it("answers for one field only", () => {
    expect(validateField(EMPTY_CHECKOUT_VALUES, "contact.name")).toBe("REQUIRED");
    expect(validateField(EMPTY_CHECKOUT_VALUES, "contact.email")).toBeNull();
    expect(validateField({ ...EMPTY_CHECKOUT_VALUES, "contact.name": "Test Customer" }, "contact.name")).toBeNull();
    expect(validateField({ ...EMPTY_CHECKOUT_VALUES, "address.floor": "x".repeat(11) }, "address.floor")).toBe(
      "TOO_LONG",
    );
  });
});

describe("mapFieldErrors", () => {
  it("puts server errors on the same fields and keeps the first code per field", () => {
    const mapped = mapFieldErrors([
      { field: "contact.phone", code: "INVALID_PHONE" },
      { field: "contact.phone", code: "TOO_LONG" },
      { field: "address.governorate", code: "INVALID_GOVERNORATE" },
    ]);
    expect(mapped).toEqual({
      errors: { "contact.phone": "INVALID_PHONE", "address.governorate": "INVALID_GOVERNORATE" },
      other: false,
    });
  });

  it("marks errors on things that are not form fields", () => {
    expect(mapFieldErrors([{ field: "expectedTotalMinor", code: "INVALID_FORMAT" }])).toEqual({
      errors: {},
      other: true,
    });
  });
});

describe("errorMessageKey", () => {
  it.each([
    ["contact.name", "REQUIRED", "nameRequired"],
    ["contact.phone", "REQUIRED", "phoneRequired"],
    ["contact.phone", "INVALID_PHONE", "phoneInvalid"],
    ["contact.email", "INVALID_EMAIL", "emailInvalid"],
    ["address.governorate", "REQUIRED", "governorateRequired"],
    ["address.governorate", "INVALID_GOVERNORATE", "governorateInvalid"],
    ["address.city", "REQUIRED", "cityRequired"],
    ["address.street", "REQUIRED", "streetRequired"],
    ["address.building", "REQUIRED", "buildingRequired"],
    ["address.landmark", "TOO_LONG", "tooLong"],
    ["note", "REQUIRED", "invalid"],
    ["contact.name", "UNKNOWN_FIELD", "invalid"],
    ["contact.name", "INVALID_FORMAT", "invalid"],
  ] as const)("%s + %s -> %s", (field, code, expected) => {
    expect(errorMessageKey(field, code)).toBe(expected);
  });
});

describe("fieldDomId", () => {
  it("gives every field its own id", () => {
    const ids = CHECKOUT_FIELDS.map(fieldDomId);
    expect(new Set(ids).size).toBe(CHECKOUT_FIELDS.length);
    expect(fieldDomId("contact.phone")).toBe("checkout-contact-phone");
    expect(fieldDomId("note")).toBe("checkout-note");
  });
});

describe("idempotency keys", () => {
  const meta = { locale: "en" as const, expectedTotalMinor: 230000 };

  it("gives a repeated submit of the same request the same key", () => {
    let made = 0;
    const keeper = createKeyKeeper(() => `key-${++made}`);
    const first = keeper.keyFor(requestSignature(FILLED, meta));
    const second = keeper.keyFor(requestSignature({ ...FILLED }, meta));
    expect(second).toBe(first);
    expect(made).toBe(1);
  });

  it("gives a new key once the customer changes anything", () => {
    let made = 0;
    const keeper = createKeyKeeper(() => `key-${++made}`);
    const first = keeper.keyFor(requestSignature(FILLED, meta));
    const edited = keeper.keyFor(requestSignature({ ...FILLED, "address.city": "Zamalek" }, meta));
    expect(edited).not.toBe(first);
  });

  it("gives a new key when the total the customer accepts changes", () => {
    let made = 0;
    const keeper = createKeyKeeper(() => `key-${++made}`);
    const first = keeper.keyFor(requestSignature(FILLED, meta));
    const repriced = keeper.keyFor(requestSignature(FILLED, { ...meta, expectedTotalMinor: 240000 }));
    expect(repriced).not.toBe(first);
  });

  it("starts a new attempt after a reset even when nothing changed", () => {
    let made = 0;
    const keeper = createKeyKeeper(() => `key-${++made}`);
    const signature = requestSignature(FILLED, meta);
    const first = keeper.keyFor(signature);
    keeper.reset();
    expect(keeper.keyFor(signature)).not.toBe(first);
  });

  it("makes keys the server's schema accepts, with or without randomUUID", () => {
    expect(validateCheckout(FILLED, { ...META, idempotencyKey: newUuid() }).ok).toBe(true);

    const original = crypto.randomUUID;
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
    try {
      const fallback = newUuid();
      expect(fallback).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(validateCheckout(FILLED, { ...META, idempotencyKey: fallback }).ok).toBe(true);
      expect(newUuid()).not.toBe(fallback);
    } finally {
      Object.defineProperty(crypto, "randomUUID", { value: original, configurable: true });
    }
  });
});

describe("submitProblem", () => {
  const cart = {
    version: 3,
    count: 1,
    empty: false,
    mode: "preview",
    lines: [],
    groups: [],
    totals: { subtotalMinor: 240000, wallDiscountMinor: 0, shippingMinor: null, totalMinor: 240000 },
    hasErrors: false,
  };

  it("reads a changed price with both totals and the server's cart", () => {
    expect(submitProblem({ status: 409, code: "PRICE_CHANGED", cart }, 230000)).toEqual({
      kind: "priceChanged",
      fromMinor: 230000,
      toMinor: 240000,
      cart,
    });
  });

  it("survives a changed price that carries no usable cart", () => {
    expect(submitProblem({ status: 409, code: "PRICE_CHANGED", cart: { nope: true } }, 230000)).toEqual({
      kind: "priceChanged",
      fromMinor: 230000,
      toMinor: null,
      cart: null,
    });
  });

  it("puts the server's validation errors on the form's fields", () => {
    expect(
      submitProblem(
        { status: 422, code: "VALIDATION_FAILED", errors: [{ field: "address.governorate", code: "INVALID_GOVERNORATE" }] },
        0,
      ),
    ).toEqual({ kind: "validation", errors: { "address.governorate": "INVALID_GOVERNORATE" } });
  });

  it("treats a validation failure the form can't fix as a plain failure", () => {
    expect(
      submitProblem({ status: 422, code: "VALIDATION_FAILED", errors: [{ field: "_", code: "UNKNOWN_FIELD" }] }, 0),
    ).toEqual({ kind: "failed" });
  });

  it("keeps the number of the request an already-sent cart belongs to", () => {
    expect(submitProblem({ status: 409, code: "CART_ALREADY_ORDERED", orderNumber: 100245 }, 0)).toEqual({
      kind: "alreadyOrdered",
      orderNumber: 100245,
    });
    expect(submitProblem({ status: 409, code: "CART_ALREADY_ORDERED", orderNumber: null }, 0)).toEqual({
      kind: "alreadyOrdered",
      orderNumber: null,
    });
  });

  it.each([
    ["PIECE_UNAVAILABLE", { kind: "unavailable", cart: null }],
    ["CART_EMPTY", { kind: "cartEmpty" }],
    ["IDEMPOTENCY_KEY_REUSED", { kind: "keyReused" }],
    ["CART_CHANGED", { kind: "cartChanged" }],
    ["RATE_LIMITED", { kind: "rateLimited" }],
    ["NETWORK", { kind: "network" }],
    ["INTERNAL", { kind: "failed" }],
    ["FORBIDDEN_ORIGIN", { kind: "failed" }],
    ["SOMETHING_NEW", { kind: "failed" }],
  ])("%s", (code, expected) => {
    expect(submitProblem({ status: 0, code }, 0)).toEqual(expected);
  });
});

describe("sortedGovernorates", () => {
  it("lists all 27 by name in each language without changing the source list", () => {
    const en = sortedGovernorates("en");
    const ar = sortedGovernorates("ar");
    expect(en).toHaveLength(27);
    expect(ar).toHaveLength(27);
    expect(en[0]?.name.en).toBe("Alexandria");
    expect(en.map((item) => item.name.en)).toEqual([...en.map((item) => item.name.en)].sort((a, b) => a.localeCompare(b, "en")));
    expect(new Set(ar.map((item) => item.code))).toEqual(new Set(en.map((item) => item.code)));
  });
});
