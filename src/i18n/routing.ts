import { defineRouting } from "next-intl/routing";

/**
 * Minimal locale routing for the app skeleton (F-01). The full negotiation
 * rules — cookie, then `Accept-Language`, then default, lowercase redirects,
 * reserved slugs — are F-02's job (02 §4, D06).
 */
export const routing = defineRouting({
  locales: ["en", "ar"],
  defaultLocale: "en",
  localePrefix: "always",
});

export type AppLocale = (typeof routing.locales)[number];
