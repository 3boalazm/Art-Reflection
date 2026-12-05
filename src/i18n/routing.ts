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
  // Written only when the visitor uses the language switch (02 §4 item 1),
  // and lasts a year rather than next-intl's session-cookie default.
  localeCookie: { maxAge: 60 * 60 * 24 * 365 },
});

export type AppLocale = (typeof routing.locales)[number];
