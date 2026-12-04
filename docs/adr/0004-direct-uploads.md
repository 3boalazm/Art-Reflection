# ADR 0004: Files upload straight from the browser to R2

Date: 2026-12-05   Status: accepted

## Context

Vercel functions cap request bodies at 4.5 MB. Receipts, print masters,
claim photos and courier labels can exceed that, and private files (receipts,
masters) must never sit on a public URL (D21).

## Decision

The browser uploads directly to Cloudflare R2 through a presigned URL that
the server issues after checking the request's permission, declared content
type and size. Private files are served only by short-lived (5-minute)
signed URLs issued after a fresh permission check; public media sits behind
the `media.{domain}` CDN with immutable, content-hashed keys.

## Alternatives

- **Proxy uploads through a Next.js route handler:** rejected — hits the
  4.5 MB body cap and makes the function hold the whole file in memory.
- **A public bucket for everything:** rejected — receipts and print masters
  would be reachable by anyone who guesses or leaks the URL.

## Consequences

- Every upload path needs a presign endpoint that validates type, size and
  the caller's permission before handing out the URL.
- Private downloads always re-check permission at signing time — a signed
  URL is never cached or reused past its 5-minute window.
