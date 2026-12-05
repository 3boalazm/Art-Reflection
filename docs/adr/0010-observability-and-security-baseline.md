# ADR 0010: Observability and security baseline — F-06

Date: 2026-12-05   Status: accepted

## Context

F-06 (09 §3, 08 §9–§12) asks for structured logs with request IDs, a
Sentry setup that doesn't page anyone for an expected business outcome,
split liveness/readiness health checks, the web-security headers and CSP
08 §9 names, a rate-limit library against the Upstash store ADR 0007
already chose, and an Origin check for state-changing handlers.

As with F-04, almost none of the business surface this would normally
attach to exists yet: there is no cart, checkout, magic-link or
order-tracking route. Building those just to exercise this story would be
the placeholder-business-code CLAUDE.md already warns against. This ADR
ships what's real now — the health endpoints, the headers every response
already gets, the Sentry classification, the format/log plumbing — and
leaves tested, ready-to-use library code for whichever story adds the
first handler that needs rate limiting or an Origin check.

## Decision

### Observability: logs and request IDs

`src/lib/observability/logger.ts` — a `pino` logger shaped to 08 §12's log
line (`ts`, `level`, `msg`, plus whatever structured fields a call site
passes: `route`, `durationMs`, `orderId`, `customerId`...). `pid`/`hostname`
are dropped (`base: null`); the timestamp and level formatters are
overridden to match the spec's field names, not pino's defaults
(`time`/numeric `level`). Verified for real (not assumed) in
`logger.test.ts`, which captures the JSON pino actually writes to an
in-memory stream.

`pino`'s own `redact` option (not string-matching after serialization)
drops a fixed list of paths — `token`, `otp`, `password`, `receipt`,
`card`, `cvv`, `address`, `authorization`, and their one-level-nested
forms — before a line is written, so CLAUDE.md's "never log tokens, OTPs,
receipts, card data, full addresses, or auth/payment request bodies" holds
even if a caller passes one of these by mistake.

`src/lib/observability/request-context.ts` — `node:async_hooks`'
`AsyncLocalStorage`, not a module-level variable (which would leak between
concurrent requests on the same server). `runWithRequestId`/`getRequestId`
carry one request's id through everything it calls; the logger's `mixin`
option reads it automatically, so call sites never pass `requestId` by
hand. `resolveRequestId` keeps an inbound `x-request-id` header or
generates one — the same pattern `src/lib/audit/service.ts` already uses
per-request, lifted into a reusable module instead of re-implemented.

`src/lib/format/mask.ts` — `maskPhone`/`maskEmail` (CLAUDE.md: "mask
phones and emails"). No such helper existed before this story.

### Sentry: expected vs. unexpected outcomes

Verified against `@sentry/nextjs@11.23.0`'s real exported API (not
guessed): `captureMessage(message, { level, extra })`, and
`captureException`'s second argument is one of two mutually exclusive
shapes (`@sentry/core`'s own `ExclusiveEventHintOrCaptureContext` type) —
a `CaptureContext`-shaped object (`level`, `extra`, ...) **or** an
`EventHint`-shaped one (`mechanism`, ...), never both in the same call.
Sentry's own `captureRequestError` (what `onRequestError` was wired to
before this story) works around that by calling `withScope` to set
context, then `captureException` with only the `mechanism` hint —
confirmed by reading its real source
(`@sentry/nextjs/build/esm/common/captureRequestError.js`).

`src/lib/observability/expected-outcome.ts` follows the same pattern:

- `ExpectedOutcomeError` — throw this (or call `reportExpectedOutcome`
  directly, for an outcome that never throws) instead of a plain `Error`
  for something expected to happen sometimes (a declined card, a rejected
  OTP).
- `captureClassifiedException(error, extra)` — `scope.setLevel("warning")`
  then `captureException(error, { mechanism: {...} })` for an
  `ExpectedOutcomeError`; the unchanged default `captureException(error,
  { extra })` for anything else.

`src/instrumentation.ts`'s `onRequestError` now checks
`isExpectedOutcomeError(error)` before delegating to Sentry's own
`captureRequestError` — an expected outcome is reported at `"warning"`
through the same scope-based mechanism, never through Sentry's
`captureRequestError` (which always marks `handled: false` and leaves the
level at its default). `instrumentation.test.ts` constructs one of each
and asserts the Sentry calls differ, mocking the Sentry module boundary —
no real network call.

### Health: liveness and readiness split

`/api/health/live` replaces the old combined `/api/health` (nothing in
the repo, `e2e/` included, referenced the old path — checked with a
repo-wide grep before deleting it). It checks nothing external, on
purpose: a dependency outage must not make the platform decide this
instance itself is dead.

`/api/health/ready` runs two real checks, in parallel:

- **Database:** `payload.db.pool.query("SELECT 1")` — `payload.db.pool`
  is the real `pg.Pool` the Postgres adapter connects with (verified in
  `@payloadcms/db-postgres`'s `DatabaseAdapter` type: `pool: Pool`, the
  same fact ADR 0009 already established for the migration/seed work).
  `src/lib/health/queries.ts` is the `queries.ts` file `eslint.config.mjs`
  exempts for the Payload import this needs (08 §3).
- **Storage:** an unauthenticated `HEAD` to R2's S3-compatible endpoint
  (`src/lib/storage/adapters/r2.ts`). Cloudflare answers with `400`/`403`,
  never `2xx`, without a signed request — any real HTTP response (not a
  network error, not a `5xx`) proves the endpoint is reachable, which is
  everything a liveness probe needs; verifying real object access needs a
  signed request, which belongs to the upload/serving code (CAT-02+), not
  this check. `R2_ACCOUNT_ID`/`R2_PRIVATE_BUCKET` aren't set in every
  environment yet, so an unconfigured environment reports
  `configured: false` and `ok: true` — the same no-op-until-configured
  pattern `sentry.server.config.ts` already uses for an unset `SENTRY_DSN`.

A failing check returns `503` and names which check failed
(`{ checks: { database: { ok }, storage: { ok, configured } } }`); the
real error (a connection string, a stack trace) stays server-side, in the
structured log line, never in the response (CLAUDE.md: no secrets in
responses). Verified for real against the actual local environment, not
just unit-tested: with `.env.local`'s `DATABASE_URL` still the
Sensitive-locked placeholder from ADR 0009's gap, `pnpm build && pnpm
start` really returns `503` with `database.ok: false`, and the server log
really shows `getaddrinfo ENOTFOUND` — proving the check fails for a real
reason, not a hard-coded one.

### Web security: headers and CSP

`next.config.ts` adds a `headers()` function to the base `nextConfig`,
before `withPayload`/`withNextIntl`/`withSentryConfig` wrap it. Verified,
not assumed, that it survives the whole chain: `withPayload`'s own source
(`@payloadcms/next/dist/withPayload/withPayload.js`) calls through to
`nextConfig.headers()` if present and appends its own entries; `withNextIntl`
doesn't touch `headers` at all; `withSentryConfig`'s config-building code
(`getFinalConfigObject.js`) doesn't either. Confirmed again end to end: a
real `pnpm build`'s `.next/routes-manifest.json` lists all of this
story's header rules plus Payload's own `Accept-CH`/`X-Powered-By` rule
appended after them, in that order; a real `pnpm build && pnpm start`
request to `/en` returns every one of them.

Two tiers:

- **Every route** (`/`, `/admin`, `/api` included): HSTS, `nosniff`,
  `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy:
  strict-origin-when-cross-origin`, and a deny-all `Permissions-Policy`
  (08 §9 says the camera opens only on P2 photo pages — none exist yet, so
  deny-all is the correct baseline, not a placeholder). HSTS has no
  `preload` yet: 08 §9 says "preload once stable", and this is this
  project's first production deploy, not a domain with a stable HTTPS
  track record.
- **The customer-facing locale pages only** (`/en`, `/ar`, and
  everything under them — not `/admin`, whose own bundle this CSP hasn't
  been verified against, and not `/api`, which returns JSON, not HTML):
  a baseline CSP (`FRONTEND_CSP` in `next.config.ts`), reconciled against
  what the one page that exists (F-05's Home page) genuinely loads — see
  the comment above it for each allowance and why. `object-src 'none'`
  and `base-uri 'self'` match 08 §9's "cached catalog pages" baseline
  exactly; `script-src`/`style-src` need `'unsafe-inline'` because
  `headers()` can only return static strings, not a per-request nonce (08
  §9's nonce tier is for dynamic routes — checkout, payment, account,
  track, Studio — none of which exist yet either). `src/lib/security/csp.ts`
  holds a tested `generateNonce`/`buildNonceCsp` pair, using the Web
  Crypto API (not `node:crypto`, so it still works if that middleware runs
  on the edge runtime) for whichever of those routes gets built first —
  wiring a nonce through `src/proxy.ts` is real, separate work, not done
  here. (One finding worth recording: the `[locale]` page turns out to
  render dynamically already, not statically, despite
  `generateStaticParams` — confirmed in a real build's output,
  `app/(frontend)/[locale]/page.js` with no prerendered `.html` file — so
  a per-request nonce is architecturally possible on it today, just not
  built in this story.)

### CSRF: the Origin-check helper

`src/lib/security/origin-check.ts` — `checkOrigin` matches 08 §9's own
design exactly ("`SameSite=Lax` cookies plus an `Origin` check on
state-changing route handlers"): checks the request's `Origin` header
first, falls back to `Referer`'s origin only when `Origin` is absent,
fails (not passes) when both are missing. Not wired into any route yet —
there is no mutating handler to attach it to; `src/proxy.ts`'s own
matcher already excludes `/api` (08 §13's architecture, confirmed when
F-02 built it), so this has to be called from each route handler itself,
not centrally.

### Rate limiting

`src/lib/rate-limit/presets.ts` — one named preset per row of 08 §9's
rate-limit table, values taken verbatim, not invented. Two rows aren't
expressible in this library's sliding-window shape and are deliberately
left out, with a comment explaining why: payment attempts (a lifetime cap
tied to one order, not a time window — needs the `orders` table PRC/CHK
adds) and staff login (Payload's own built-in `maxLoginAttempts`/
`lockTime`, not Upstash-backed).

`src/lib/rate-limit/adapters/upstash.ts` — `@upstash/ratelimit` +
`@upstash/redis`, a 300 ms timeout (08 §9's exact figure). Verified
against `@upstash/ratelimit@2.2.4`'s real source
(`dist/index.mjs`): on its own, the SDK's `timeout` option makes
`.limit()` **fail open** on a slow response (`applyTimeout` races the
real call against a timer that resolves `{ success: true, reason:
"timeout" }`) — correct for most presets, but wrong for the two 08 §9
calls out as fail-closed (magic-link, track-order). This adapter checks
`reason === "timeout"` and flips the decision for those; a genuine thrown
error (confirmed in the same source: `safeEval` lets a real Redis failure
propagate, it does not convert it to a timeout response) is caught and
classified the same way. `adapters/memory.ts` is the in-memory fake for
tests; `service.ts`'s `checkRateLimit` no-ops (allows everything,
`configured: false`) when `UPSTASH_REDIS_REST_URL`/`_TOKEN` aren't set,
matching the Sentry/R2 pattern.

`service.ts` also exports `withRateLimit` — the shared route wrapper ADR
0007 already named ("every sensitive route goes through the shared
`route()` wrapper ... so the check is never forgotten on a new handler").
It lives in `service.ts`, not a plain `src/lib` file, for the same reason
Payload imports live in `queries.ts`: it needs `next/server`, and that's
the file `eslint.config.mjs` exempts for it. Not imported by any route yet
— same reason as the Origin check — but real, tested infrastructure
(429 + `Retry-After`, the handler never called once blocked), not a
placeholder.

## Verification

`pnpm lint`, `pnpm typecheck`, `pnpm test` (all new and existing tests),
`pnpm build`, `pnpm test:e2e` (`e2e/routing.spec.ts` re-verified
specifically, since this story's headers could have affected it — all 14
tests still pass) all pass. `pnpm build && pnpm start` was used to check
`/en`'s and `/api/health/{live,ready}`'s real response headers and bodies
against a running server, not just the unit tests above — see "Health"
and "Web security" for what that confirmed. `azm check` on the changed
paths found two leads, both false: a "money as floating point" match on a
code comment in `presets.ts` that happens to contain the digits of a P2
backlog label, and a "hard-coded localhost URL" match on two test files'
literal `http://localhost` strings, which are test fixtures, not a
production base URL.

## Alternatives

- **Build a generic `route()` wrapper that bundles rate limiting, the
  Origin check and request-id propagation into one thing:** rejected for
  now — with no real route to wrap, a combined wrapper would be guessing
  at a shape instead of discovering it from a real handler's needs.
  `withRateLimit` alone is concrete enough (it matches ADR 0007's own
  wording) to build now; the Origin check stays a plain function a route
  calls directly.
- **Fully implement the nonce-based CSP now, since the `[locale]` page
  turns out to render dynamically:** rejected — it needs `src/proxy.ts`
  wiring and verification against Next's documented nonce-propagation
  behavior for this Next.js version, which is real, separate work from
  "ship the baseline headers every response gets today."
- **Skip the R2 health check until R2 is actually wired into an upload
  route:** rejected — 08 §12 asks for it, and an unauthenticated
  reachability check costs nothing and degrades honestly
  (`configured: false`) in an environment that hasn't set it up yet.

## Consequences

- Every future route handler that logs, calls Sentry, needs a rate limit
  or an Origin check has a tested module to call, not a pattern to
  reinvent.
- `/api/health/ready` is the one thing this story leaves actually wired
  up end to end — it's the only "health" story item with no business
  route to wait for.
- The nonce-CSP helper and `withRateLimit`/`checkOrigin` are inert until a
  future story's route calls them; nothing here changes behavior for any
  route that exists today, except the two liveness/readiness endpoints and
  the headers every response now carries.
