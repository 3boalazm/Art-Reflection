import { describe, expect, it } from "vitest";

import { routing } from "./routing";

describe("routing", () => {
  it("supports English and Arabic, with English as the fallback", () => {
    expect(routing.locales).toEqual(["en", "ar"]);
    expect(routing.defaultLocale).toBe("en");
  });

  it("always shows the locale prefix, so '/' can negotiate a redirect (D06)", () => {
    expect(routing.localePrefix).toBe("always");
  });
});
