export type RateLimitPreset = {
  /** Used as the Redis key prefix — stable, never renamed once shipped. */
  name: string;
  limit: number;
  windowMs: number;
  /** 08 §9: "limits fail open ... except magic-link and track-order requests, which fail closed." */
  failMode: "open" | "closed";
};

function preset(name: string, limit: number, windowMs: number, failMode: "open" | "closed" = "open"): RateLimitPreset {
  return { name, limit, windowMs, failMode };
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/**
 * One named preset per row of 08 §9's rate-limit table, values taken
 * verbatim from the spec — not invented. Two rows aren't here because they
 * don't fit this library's shape:
 *
 * - **Payment attempts (5 per order):** a lifetime cap tied to one order's
 *   whole life, not a sliding time window — needs a counter keyed to the
 *   order and reset by the order's own lifecycle, which doesn't exist
 *   until PRC/CHK adds the `orders` table. Worked example for that story,
 *   not a preset this library's sliding-window shape can honestly express.
 * - **Staff login:** "Payload lockout" — Payload's own built-in
 *   `maxLoginAttempts`/`lockTime` auth-collection options, not
 *   Upstash-backed. Set on `src/collections/Staff.ts` when login lands,
 *   not through this module.
 *
 * None of these are wired to a route yet — there is no cart, checkout,
 * magic-link or order-tracking handler to call `checkRateLimit` from
 * (CLAUDE.md: don't build placeholder business routes). This is the
 * ready, tested table for whichever story adds the first one.
 */
export const RATE_LIMIT_PRESETS = {
  magicLinkPerEmail: preset("magic-link:email", 3, 15 * MINUTE_MS, "closed"),
  magicLinkPerIp: preset("magic-link:ip", 10, 15 * MINUTE_MS, "closed"),
  trackOrderPerIp: preset("track-order:ip", 10, 10 * MINUTE_MS, "closed"),
  trackOrderPerOrder: preset("track-order:order", 5, 10 * MINUTE_MS, "closed"),
  placeOrderPerCart: preset("place-order:cart", 5, 10 * MINUTE_MS),
  placeOrderPerIp: preset("place-order:ip", 5, 10 * MINUTE_MS),
  receiptUploadPerOrder: preset("receipt-upload:order", 5, HOUR_MS),
  promoCodePerCart: preset("promo-code:cart", 10, 10 * MINUTE_MS),
  promoCodePerIp: preset("promo-code:ip", 10, 10 * MINUTE_MS),
  listingSearchPricingPerIp: preset("listing-search-pricing:ip", 120, MINUTE_MS),
  contactNewsletterPerIp: preset("contact-newsletter:ip", 5, HOUR_MS),
  cartChangesPerCart: preset("cart-changes:cart", 60, MINUTE_MS),
  cartChangesPerIp: preset("cart-changes:ip", 600, MINUTE_MS),
  addWallToCartPerCart: preset("add-wall-to-cart:cart", 10, MINUTE_MS),
  // P2 (06 §1's backlog, not built in P1) — kept here anyway since the
  // table gives real values and a constant costs nothing to have ready.
  saveShareWallPerGuestOrCustomer: preset("save-share-wall:guest-or-customer", 30, HOUR_MS),
  saveShareWallPerIp: preset("save-share-wall:ip", 200, HOUR_MS),
  swapCandidatesPerCartOrGuest: preset("swap-candidates:cart-or-guest", 60, MINUTE_MS),
  swapCandidatesPerIp: preset("swap-candidates:ip", 600, MINUTE_MS),
  orderStatusPollingPerOrder: preset("order-status-polling:order", 40, MINUTE_MS),
  // "cached hits don't count" (08 §9) is the caller's job: only call
  // checkRateLimit for a cache miss, never for a cache hit.
  ogImagesPerIp: preset("og-images:ip", 60, MINUTE_MS),
} as const satisfies Record<string, RateLimitPreset>;
