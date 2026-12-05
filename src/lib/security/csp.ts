/**
 * A nonce-based CSP, ready for whichever future dynamic route wires it up
 * through `src/proxy.ts` (middleware) — Next's own documented pattern:
 * middleware generates a nonce per request, sets it as the `x-nonce`
 * request header (Next reads this and stamps it onto every inline
 * `<script>` it renders) and as part of this module's CSP string on the
 * response. Not wired into any route yet — `next.config.ts`'s
 * `FRONTEND_CSP` is the one actually serving requests today, since
 * `headers()` can only return static strings, not a per-request nonce
 * (see its comment for why). Uses the Web Crypto API (`crypto`, `btoa`),
 * not `node:crypto`, so it works unchanged if that middleware ever runs on
 * the edge runtime.
 */

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** A fresh, unguessable per-request nonce — 16 random bytes, base64-encoded. */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toBase64(bytes);
}

/**
 * `'strict-dynamic'` lets a nonce-allowed script load further scripts
 * without each needing its own nonce or hash — the standard pairing for a
 * nonce CSP (without it, every dynamically injected script, e.g. Next's
 * own chunk loader, would also need an explicit nonce).
 */
export function buildNonceCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}
