/**
 * A plain CSRF-style Origin check for a future state-changing route handler
 * (08 §9: a cookie-authenticated mutation must check `Origin`/`Referer`
 * against the site's own origin). Not wired into any route yet — there is
 * no cart/checkout/magic-link mutation to attach it to (CLAUDE.md: don't
 * build placeholder business routes). This is the ready, tested helper for
 * whichever story adds the first one.
 */
export type OriginCheckResult =
  | { allowed: true }
  | { allowed: false; reason: "missing" | "mismatch" };

/**
 * `origin` and `referer` are the request's own `Origin`/`Referer` header
 * values (or `null` if absent); `siteOrigin` is this app's own origin
 * (scheme + host + port), e.g. `new URL(publicEnv.NEXT_PUBLIC_SITE_URL).origin`.
 *
 * Checks `Origin` first (sent by every modern browser on a state-changing
 * request); falls back to `Referer`'s origin only when `Origin` is absent
 * (some same-origin navigations omit it). Missing both is treated as a
 * failure, not a pass — a browser request to a mutating endpoint always
 * sends at least one of them.
 */
export function checkOrigin(request: { origin: string | null; referer: string | null }, siteOrigin: string): OriginCheckResult {
  const candidate = request.origin ?? refererOrigin(request.referer);

  if (!candidate) {
    return { allowed: false, reason: "missing" };
  }
  if (candidate !== siteOrigin) {
    return { allowed: false, reason: "mismatch" };
  }
  return { allowed: true };
}

function refererOrigin(referer: string | null): string | null {
  if (!referer) {
    return null;
  }
  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}
