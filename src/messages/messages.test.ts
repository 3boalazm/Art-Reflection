import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";

import en from "./en.json";
import ar from "./ar.json";

const ARABIC_INDIC_DIGIT = /[٠-٩]/;

function keyPaths(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) {
    return [prefix];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    keyPaths(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe("message parity", () => {
  it("has the same keys in en.json and ar.json", () => {
    const enKeys = keyPaths(en).sort();
    const arKeys = keyPaths(ar).sort();
    const onlyInEn = enKeys.filter((key) => !arKeys.includes(key));
    const onlyInAr = arKeys.filter((key) => !enKeys.includes(key));

    expect(onlyInEn, "keys present in en.json but missing from ar.json").toEqual([]);
    expect(onlyInAr, "keys present in ar.json but missing from en.json").toEqual([]);
  });
});

describe("Arabic plural forms (shop.count)", () => {
  const t = createTranslator({ locale: "ar", messages: ar });

  // CLDR category for each count, confirmed with `new Intl.PluralRules("ar").select(n)`.
  const cases: Array<[count: number, expected: string]> = [
    [0, "لا توجد أعمال"],
    [1, "عمل فني واحد"],
    [2, "عملان فنيان"],
    [3, "3 أعمال فنية"],
    [11, "11 عملًا فنيًا"],
    [100, "100 عمل فني"],
    [103, "103 أعمال فنية"],
  ];

  it.each(cases)("count %i resolves to the %s branch", (count, expected) => {
    expect(t("shop.count", { count, countText: String(count) })).toBe(expected);
  });

  it("never prints an Arabic-Indic digit", () => {
    for (const [count] of cases) {
      const result = t("shop.count", { count, countText: String(count) });
      expect(ARABIC_INDIC_DIGIT.test(result)).toBe(false);
    }
  });
});

describe("Arabic plural forms (pdp.leadTime)", () => {
  const t = createTranslator({ locale: "ar", messages: ar });

  // `max` is never 0 in practice (05 §8); zero and many both fall back to
  // `other` here since this message only defines one/two/few/other.
  const cases: Array<[max: number, expected: string]> = [
    [0, "يُصنع حسب الطلب · يُشحن خلال 0 يوم عمل"],
    [1, "يُصنع حسب الطلب · يُشحن خلال يوم عمل واحد"],
    [2, "يُصنع حسب الطلب · يُشحن خلال يومَي عمل"],
    [3, "يُصنع حسب الطلب · يُشحن خلال 3 أيام عمل"],
    [11, "يُصنع حسب الطلب · يُشحن خلال 11 يوم عمل"],
    [100, "يُصنع حسب الطلب · يُشحن خلال 100 يوم عمل"],
    [103, "يُصنع حسب الطلب · يُشحن خلال 103 أيام عمل"],
  ];

  it.each(cases)("max %i resolves as expected", (max, expected) => {
    expect(t("pdp.leadTime", { max, range: String(max) })).toBe(expected);
  });

  it("never prints an Arabic-Indic digit", () => {
    for (const [max] of cases) {
      const result = t("pdp.leadTime", { max, range: String(max) });
      expect(ARABIC_INDIC_DIGIT.test(result)).toBe(false);
    }
  });
});
