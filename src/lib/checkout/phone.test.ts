import { describe, expect, it } from "vitest";

import { formatEgyptMobile, normalizeEgyptMobile, toWesternDigits } from "./phone";

describe("normalizeEgyptMobile", () => {
  it.each([
    ["01001234567", "+201001234567"],
    ["0100 123 4567", "+201001234567"],
    ["010-0123-4567", "+201001234567"],
    ["+201112345678", "+201112345678"],
    ["201212345678", "+201212345678"],
    ["1512345678", "+201512345678"],
    ["٠١٠٠١٢٣٤٥٦٧", "+201001234567"],
    ["۰۱۰۰۱۲۳۴۵۶۷", "+201001234567"],
  ])("accepts %s", (input, expected) => {
    expect(normalizeEgyptMobile(input)).toBe(expected);
  });

  it.each(["", "0100123456", "010012345678", "01301234567", "0223456789", "+441632960961", "abc"])(
    "rejects %s",
    (input) => {
      expect(normalizeEgyptMobile(input)).toBeNull();
    },
  );
});

describe("formatting", () => {
  it("writes a number the local way", () => {
    expect(formatEgyptMobile("+201001234567")).toBe("010 0123 4567");
  });

  it("leaves anything else untouched", () => {
    expect(formatEgyptMobile("+441632960961")).toBe("+441632960961");
  });

  it("converts Arabic-Indic digits only", () => {
    expect(toWesternDigits("شقة ٣ - Apt 3")).toBe("شقة 3 - Apt 3");
  });
});
