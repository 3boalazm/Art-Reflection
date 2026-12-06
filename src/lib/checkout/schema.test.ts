import { describe, expect, it } from "vitest";

import { CheckoutInputSchema, toFieldErrors } from "./schema";

const valid = {
  idempotencyKey: "3f2b8c1e-7a44-4c59-9d2e-0b6f1a2c3d4e",
  expectedTotalMinor: 190000,
  locale: "en",
  contact: { name: "  Test   Buyer ", phone: "0100 123 4567", email: "" },
  address: {
    governorate: "EG-C",
    city: "Nasr City",
    street: "12 Example Street",
    building: "٧",
    floor: "",
    apartment: "4",
    landmark: undefined,
  },
  note: "",
};

describe("CheckoutInputSchema", () => {
  it("accepts a valid request and normalizes it", () => {
    const result = CheckoutInputSchema.parse(valid);
    expect(result.contact.name).toBe("Test Buyer");
    expect(result.contact.phone).toBe("+201001234567");
    expect(result.contact.email).toBeNull();
    expect(result.address.building).toBe("7");
    expect(result.address.floor).toBeNull();
    expect(result.address.apartment).toBe("4");
    expect(result.address.landmark).toBeNull();
    expect(result.note).toBeNull();
  });

  it("refuses a client-sent price, total or any unknown field", () => {
    for (const extra of [{ totalMinor: 1 }, { unitPriceMinor: 1 }, { discount: 50 }]) {
      const result = CheckoutInputSchema.safeParse({ ...valid, ...extra });
      expect(result.success).toBe(false);
    }
    const nested = CheckoutInputSchema.safeParse({ ...valid, contact: { ...valid.contact, role: "staff" } });
    expect(nested.success).toBe(false);
  });

  it("reports stable codes per field", () => {
    const result = CheckoutInputSchema.safeParse({
      ...valid,
      contact: { name: "", phone: "12345", email: "not-an-email" },
      address: { ...valid.address, governorate: "EG-XX", street: "" },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = Object.fromEntries(toFieldErrors(result.error).map((item) => [item.field, item.code]));
      expect(errors["contact.name"]).toBe("REQUIRED");
      expect(errors["contact.phone"]).toBe("INVALID_PHONE");
      expect(errors["contact.email"]).toBe("INVALID_EMAIL");
      expect(errors["address.governorate"]).toBe("INVALID_GOVERNORATE");
      expect(errors["address.street"]).toBe("REQUIRED");
    }
  });

  it("requires a UUID idempotency key and a non-negative integer total", () => {
    expect(CheckoutInputSchema.safeParse({ ...valid, idempotencyKey: "abc" }).success).toBe(false);
    expect(CheckoutInputSchema.safeParse({ ...valid, expectedTotalMinor: -1 }).success).toBe(false);
    expect(CheckoutInputSchema.safeParse({ ...valid, expectedTotalMinor: 19.5 }).success).toBe(false);
  });

  it("accepts an email when one is given", () => {
    const result = CheckoutInputSchema.parse({ ...valid, contact: { ...valid.contact, email: " Buyer@Example.com " } });
    expect(result.contact.email).toBe("buyer@example.com");
  });
});
