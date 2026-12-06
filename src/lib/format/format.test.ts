import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { AppLocale } from "@/lib/types";

import {
  compareText,
  formatDate,
  formatDimensions,
  formatMoney,
  formatNumber,
  formatOrderNumber,
  formatPercent,
  formatPhone,
  isolateLtr,
  LRI,
  MINUS,
  millimetresToCm,
  PDI,
} from "./index";

const locales: AppLocale[] = ["en", "ar"];

// Arabic-Indic (U+0660-0669) and Persian (U+06F0-06F9) digits must never appear (D07).
const NON_WESTERN_DIGITS = /[٠-٩۰-۹]/;

describe("formatMoney", () => {
  it("matches the 05 table", () => {
    expect(formatMoney(190000, "en")).toBe("EGP 1,900");
    expect(formatMoney(190000, "ar")).toBe("1,900 ج.م");
  });

  it("matches the 05 table for a signed amount: only the number is isolated in Arabic", () => {
    expect(formatMoney(-28500, "en", { signed: true })).toBe("−EGP 285");
    expect(formatMoney(-28500, "ar", { signed: true })).toBe("⁦−285⁩ ج.م");
  });

  it("shows decimals only when the piasters are non-zero", () => {
    expect(formatMoney(190050, "en")).toBe("EGP 1,900.50");
    expect(formatMoney(190005, "ar")).toBe("1,900.05 ج.م");
    expect(formatMoney(99, "en")).toBe("EGP 0.99");
    expect(formatMoney(100, "en")).toBe("EGP 1");
  });

  it("groups thousands and prints zero without a sign", () => {
    expect(formatMoney(123456700, "en")).toBe("EGP 1,234,567");
    expect(formatMoney(123456700, "ar")).toBe("1,234,567 ج.م");
    expect(formatMoney(0, "en", { signed: true })).toBe("EGP 0");
    expect(formatMoney(-0, "ar", { signed: true })).toBe("0 ج.م");
  });

  it("prints + on a positive amount only when signed", () => {
    expect(formatMoney(12000, "en", { signed: true })).toBe("+EGP 120");
    expect(formatMoney(12000, "ar", { signed: true })).toBe("⁦+120⁩ ج.م");
    expect(formatMoney(12000, "en")).toBe("EGP 120");
  });

  it("never drops the minus of a negative amount, signed or not", () => {
    expect(formatMoney(-28500, "en")).toBe("−EGP 285");
    expect(formatMoney(-28500, "ar")).toBe("⁦−285⁩ ج.م");
  });

  it("uses U+2212, not a hyphen", () => {
    expect(formatMoney(-100, "en")).not.toContain("-");
    expect(formatMoney(-100, "en").startsWith(MINUS)).toBe(true);
  });
});

describe("formatDimensions", () => {
  it("matches the 05 table", () => {
    expect(formatDimensions(460, 634, "en")).toBe("46 × 63.4 cm");
    expect(formatDimensions(460, 634, "ar")).toBe("46 × 63.4 سم");
  });

  it("is never isolated: the bidi algorithm orders it", () => {
    expect(formatDimensions(460, 634, "ar")).not.toContain(LRI);
    expect(formatDimensions(460, 634, "ar")).not.toContain(PDI);
  });

  it.each([
    [210, 297, "21 × 29.7 cm"],
    [250, 337, "25 × 33.7 cm"],
    [337, 460, "33.7 × 46 cm"],
    [297, 420, "29.7 × 42 cm"],
    [420, 594, "42 × 59.4 cm"],
    [634, 881, "63.4 × 88.1 cm"],
    [1900, 2700, "190 × 270 cm"],
    [5, 10000, "0.5 × 1,000 cm"],
  ])("formats %i × %i mm as %s", (w, h, expected) => {
    expect(formatDimensions(w, h, "en")).toBe(expected);
  });

  it("shows at most one decimal and drops a trailing .0", () => {
    expect(millimetresToCm(460)).toBe("46");
    expect(millimetresToCm(634)).toBe("63.4");
    expect(millimetresToCm(60.5)).toBe("6.1");
  });
});

describe("formatNumber", () => {
  it("groups thousands with Western digits in both languages", () => {
    expect(formatNumber(1900, "en")).toBe("1,900");
    expect(formatNumber(1900, "ar")).toBe("1,900");
    expect(formatNumber(0, "ar")).toBe("0");
    expect(formatNumber(7, "ar")).toBe("7");
    expect(formatNumber(2.5, "ar")).toBe("2.5");
  });

  it("isolates a negative number in Arabic so the minus stays in front", () => {
    expect(formatNumber(-12, "en")).toBe("−12");
    expect(formatNumber(-12, "ar")).toBe("⁦−12⁩");
    expect(formatNumber(-0, "ar")).toBe("0");
  });
});

describe("formatDate", () => {
  it("matches the 05 table", () => {
    expect(formatDate("2026-12-14", "en")).toBe("14 Dec 2026");
    expect(formatDate("2026-12-14", "ar")).toBe("14 ديسمبر 2026");
  });

  it("uses Egyptian Arabic month names for every month", () => {
    const names = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
    names.forEach((name, index) => {
      const iso = `2026-${String(index + 1).padStart(2, "0")}-05`;
      expect(formatDate(iso, "ar")).toBe(`5 ${name} 2026`);
    });
  });

  it("keeps a date-only string on its own calendar day", () => {
    expect(formatDate("2026-01-01", "en")).toBe("1 Jan 2026");
  });

  it("shows an instant on its calendar day in Cairo", () => {
    // 22:30 UTC is already the next day in Cairo (UTC+2 in winter).
    expect(formatDate("2026-12-14T22:30:00Z", "en")).toBe("15 Dec 2026");
    expect(formatDate(new Date("2026-12-14T10:00:00Z"), "ar")).toBe("14 ديسمبر 2026");
  });

  it("rejects a value that is not a date", () => {
    expect(() => formatDate("not a date", "en")).toThrow(RangeError);
    expect(() => formatDate("2026-13-01", "en")).toThrow(RangeError);
  });
});

describe("formatPhone", () => {
  it("matches the 05 table", () => {
    expect(formatPhone("+201012345678", "en")).toBe("010 1234 5678");
    expect(formatPhone("+201012345678", "ar")).toBe("⁦010 1234 5678⁩");
  });

  it("accepts the national form and stray spaces", () => {
    expect(formatPhone("01012345678", "en")).toBe("010 1234 5678");
    expect(formatPhone("+20 101 234 5678", "en")).toBe("010 1234 5678");
  });

  it("returns any other number as written, still isolated in Arabic", () => {
    expect(formatPhone("+442071234567", "en")).toBe("+442071234567");
    expect(formatPhone("+442071234567", "ar")).toBe("⁦+442071234567⁩");
  });
});

describe("formatPercent", () => {
  it("matches the 05 table", () => {
    expect(formatPercent(500, "en")).toBe("5%");
    expect(formatPercent(500, "ar")).toBe("⁦5%⁩");
  });

  it("keeps only the decimals that carry a value", () => {
    expect(formatPercent(800, "en")).toBe("8%");
    expect(formatPercent(1000, "en")).toBe("10%");
    expect(formatPercent(750, "en")).toBe("7.5%");
    expect(formatPercent(1234, "en")).toBe("12.34%");
    expect(formatPercent(5, "en")).toBe("0.05%");
    expect(formatPercent(0, "en")).toBe("0%");
    expect(formatPercent(-250, "en")).toBe("−2.5%");
  });
});

describe("formatOrderNumber", () => {
  it("matches the 05 table", () => {
    expect(formatOrderNumber(100245, "en")).toBe("#100245");
    expect(formatOrderNumber(100245, "ar")).toBe("⁦#100245⁩");
  });
});

describe("compareText", () => {
  it("sorts with the locale's collator, not by code unit", () => {
    expect(["b", "A", "a", "B"].sort((a, b) => compareText(a, b, "en"))).toEqual(["a", "A", "b", "B"]);
    expect(["جيزة", "أسوان", "القاهرة", "بورسعيد"].sort((a, b) => compareText(a, b, "ar"))).toEqual(
      [...["جيزة", "أسوان", "القاهرة", "بورسعيد"]].sort(new Intl.Collator("ar").compare),
    );
    expect(compareText("a", "a", "en")).toBe(0);
  });
});

describe("isolateLtr", () => {
  it("wraps in U+2066 … U+2069", () => {
    expect(isolateLtr("x")).toBe("⁦x⁩");
  });
});

describe("digits (D07)", () => {
  it("never prints Arabic-Indic or Persian digits, in any helper or locale", () => {
    const anyAmount = fc.integer({ min: -2_000_000_000, max: 2_000_000_000 });
    fc.assert(
      fc.property(
        anyAmount,
        fc.integer({ min: 0, max: 100_000 }),
        fc.integer({ min: 0, max: 100_000 }),
        fc.double({ min: -1e9, max: 1e9, noNaN: true }),
        fc.date({ min: new Date("2000-01-01T00:00:00Z"), max: new Date("2100-01-01T00:00:00Z"), noInvalidDate: true }),
        fc.boolean(),
        (minor, wMm, hMm, n, date, signed) => {
          for (const locale of locales) {
            const outputs = [
              formatMoney(minor, locale, { signed }),
              formatDimensions(wMm, hMm, locale),
              formatNumber(n, locale),
              formatNumber(minor, locale),
              formatPercent(minor % 100_000, locale),
              formatOrderNumber(Math.abs(minor), locale),
              formatDate(date, locale),
              formatPhone("+201012345678", locale),
            ];
            for (const output of outputs) {
              expect(output).not.toMatch(NON_WESTERN_DIGITS);
            }
          }
        },
      ),
    );
  });

  it("balances every isolate it opens", () => {
    fc.assert(
      fc.property(fc.integer({ min: -2_000_000_000, max: 2_000_000_000 }), fc.boolean(), (minor, signed) => {
        const outputs = [
          formatMoney(minor, "ar", { signed }),
          formatNumber(minor, "ar"),
          formatPercent(minor % 100_000, "ar"),
          formatOrderNumber(Math.abs(minor), "ar"),
        ];
        for (const output of outputs) {
          expect(output.split(LRI).length).toBe(output.split(PDI).length);
        }
      }),
    );
  });

  it("formats money identically from the same piasters (no float drift)", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2_000_000_000 }), (minor) => {
        const text = formatMoney(minor, "en").replace("EGP ", "").replaceAll(",", "");
        const [pounds, piasters = "00"] = text.split(".");
        expect(Number(pounds) * 100 + Number(piasters)).toBe(minor);
      }),
    );
  });
});

describe("formatLength", () => {
  it("prints one length in centimetres with the locale's unit", async () => {
    const { formatLength } = await import("./index");
    expect(formatLength(25, "en")).toBe("2.5 cm");
    expect(formatLength(30, "ar")).toBe("3 سم");
  });
});
