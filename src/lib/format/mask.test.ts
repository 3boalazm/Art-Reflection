import { describe, expect, it } from "vitest";

import { maskEmail, maskPhone } from "./mask";

describe("maskPhone", () => {
  it("keeps the first 4 and last 3 digits of an Egyptian mobile number", () => {
    expect(maskPhone("01234567890")).toBe("0123****890");
  });

  it("masks a short value entirely", () => {
    expect(maskPhone("1234")).toBe("****");
  });
});

describe("maskEmail", () => {
  it("keeps the first local-part character and the whole domain", () => {
    expect(maskEmail("jane.doe@example.com")).toBe("j*******@example.com");
  });

  it("masks a value with no @ entirely", () => {
    expect(maskEmail("not-an-email")).toBe("************");
  });
});
