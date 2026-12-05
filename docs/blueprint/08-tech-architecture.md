# 08 · Tech architecture

How ART Reflection is built and run. This document covers:
- stack, code organization, rendering and caching;
- the critical request flows, payments, shipping and notifications;
- auth and security, privacy;
- performance, observability, environments and testing;
- the AI services of P2.

Built against the studio library's rules: `azm-fe-react-next`, `azm-fe-performance`, `azm-fe-testing`, `azm-be-architecture`, `azm-be-security`, `azm-be-auth`, `azm-be-integrations`, `azm-be-observability`, `azm-be-devops`, `azm-be-database`, `azm-be-commerce-payments`.

## 1. Stack (D05: proposed, confirm in Q1)

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js (App Router), React, TypeScript `strict` | Server rendering for fast Arabic and English pages on phones; one codebase for storefront, API and admin. Pin the Next.js version Payload supports at F-01 |
| CMS, admin, back end | Payload 3 inside the same Next.js app (`/admin`) | Generated, localized admin with access control; Local API in server code; drafts, versions, live preview; jobs queue |
| Database | PostgreSQL 16 on Neon, Frankfurt | Managed, point-in-time recovery, a database branch per preview. Pooled connection for the app, direct connection for migrations |
| Files | Cloudflare R2: a public bucket behind `media.{domain}` and a private bucket served by signed URLs | S3-compatible with no egress fees for an image-heavy catalog. Payload's S3 storage adapter with direct client uploads |
| Hosting | Vercel Pro, functions in `fra1` next to the database | Preview per pull request, instant rollback, cron. Pro is required for commercial use and minute-level cron. Verify both providers' region lists at F-03 |
| Styling | Tailwind CSS with logical utilities, CSS variables from `DESIGN.md`, Radix primitives | Tokens-only styling with accessible behavior (05) |
| i18n | next-intl: locale segment, ICU messages | Arabic plurals, RTL, per-locale routes (02, 05) |
| Client state | The URL; TanStack Query for per-request server data (cart, saved states); Zustand only inside the Studio (P2) | §4, 04 › §18 |
| Validation | Zod schemas shared by forms, route handlers, `WallDesign` and env | One schema per trust boundary |
| Customer sign-in | Better Auth with its magic-link plugin; database sessions in the same PostgreSQL (D18) | A maintained library instead of hand-rolled tokens. P1 Should, since accounts are optional (D15) |
| Staff sign-in | Payload auth + a second factor (§9) | |
| Payments | Paymob (cards, wallets, instalments if enabled) · InstaPay (manual) · cash on delivery | D10 · §6 |
| Shipping | Courier with an API and COD (Bosta proposed) behind `ShippingProvider` | D11 · §7 |
| Email | Resend with React Email templates | §8 |
| Background work | Payload's jobs queue used as a transactional outbox, run by Vercel Cron and `after()` (D19) | Side effects happen after commit, retried and idempotent |
| Rate limiting | Upstash Redis (`@upstash/ratelimit`) + Vercel Firewall rules | Keyed limits on a serverless platform |
| Observability | Sentry (errors, traces, cron monitors), JSON logs to a log drain, external uptime checks | §12 |
| Analytics | PostHog (EU host), GA4 with consent mode, Meta Pixel + Conversions API: all after consent | §10 |
| Testing | Vitest (+ fast-check), Playwright (+ axe, screenshots in the Playwright container), PostgreSQL in CI | §14 |
| AI (P2) | Claude API through the official TypeScript SDK, `claude-opus-5-5` by default | §15 |

## 2. System context

```mermaid
flowchart LR
  B[Customer browser]
  subgraph V["Vercel (fra1)"]
    N[Next.js storefront and route handlers]
    P[Payload admin, Local API and jobs]
  end
  DB[(Neon PostgreSQL)]
  RP[(R2 public media CDN)]
  RS[(R2 private files)]
  PM[Paymob]
  CR[Courier API]
  EM[Resend]
  WA[WhatsApp Cloud API, P2]
  AI[Claude API, P2]
  OB[Sentry, log drain, uptime]
  AN[PostHog, GA4, Meta after consent]

  B -- pages and API --> N
  B -- images --> RP
  B -- signed upload and download --> RS
  B -- hosted checkout --> PM
  N <--> DB
  P <--> DB
  P --> RP
  N --> RS
  PM -- signed webhook --> N
  CR -- signed webhook --> N
  N -- jobs --> EM
  N -- jobs --> CR
  N -- jobs --> WA
  N --> AI
  N --> OB
  B --> AN
  N -- server events --> AN
```

## 3. Code organization

```
src/
  app/
    (frontend)/[locale]/...      routes only: layouts, pages, loading, error, not-found
    (payload)/admin/...          Payload admin
    api/                         route handlers: cart, checkout, pricing, walls, og, uploads, webhooks, cron, health
  collections/  globals/         Payload configuration per entity (06)
  migrations/                    Payload migrations, plus hand-written constraints and indexes
  lib/                           one folder per business capability:
    catalog/ pricing/ layout/ cart/ checkout/ orders/ payments/ shipping/ production/
    inventory/ promotions/ customers/ identity/ notifications/ search/ recommend/
    reporting/ geo/ format/ ai/ (P2)
      *.ts           pure domain functions and transition maps: no Next.js, Payload or SDK imports
      service.ts     transactions, state machines, queued side effects
      queries.ts     'server-only' data access: checks session and permission, returns small DTOs
      adapters/      providers behind ports, each with a fake for tests
    env.ts           Zod-validated environment, imported everywhere instead of process.env
  components/        ui/ layout/ physical/ catalog/ product/ walls/ commerce/ account/ content/ (05)
  messages/          en.json, ar.json
  styles/            tokens.css generated from DESIGN.md
docs/
  blueprint/         this folder
  adr/               NNNN-title.md: context, decision, alternatives, consequences
```

- **Thin routes.** Pages, route handlers and Server Actions parse input, call `queries` or a service, then render or respond. Pricing, permission and transition logic never live in them or in components.
- **Ports and adapters:**

  | Port | Adapters |
  |---|---|
  | `PaymentProvider` | Paymob, fake |
  | `ShippingProvider` | courier, fake |
  | `MessageSender` | Resend; WhatsApp (P2); fake |
  | `FileStore` | R2; local |
  | `AiClient` (P2) | Claude; fake |

- **Dependency direction.** Checkout uses catalog, pricing, inventory, promotions and payments. Payments and shipping know nothing about checkout. No cycles. Lint enforces the boundaries (`eslint-plugin-boundaries`): pure modules can't import frameworks or SDKs.
- **ADRs.** F-01 writes the first ones: stack, customer/staff auth split, jobs as outbox, direct uploads, caching model, search in PostgreSQL, rate-limit store.

## 4. Rendering and caching

Server Components by default. `'use client'` appears only on interactive leaves: `Configurator`, filters, `CartDrawer`, `RoomPreview`'s scene switcher and the Studio. Every data route has `loading.tsx` (a skeleton shaped like the page), `error.tsx` and `notFound()`. Request APIs are awaited (`params`, `searchParams`, `cookies()`).

- **Status before streaming.** A route-level `loading.tsx` sends `200` with the skeleton before the page finishes; after that, `notFound()` only adds a `noindex` tag and `permanentRedirect()` becomes a client-side meta refresh. Detail routes (artwork, collection, gallery wall, artist, article, facet landing) resolve the slug before streaming: in middleware against a cached slug map, or in the segment's `layout.tsx`, which sits outside its `loading.tsx`. The skeleton stays for the page body.
  - The slug lookup answers: published → `200`; renamed → one permanent redirect to the current slug (`308` from `permanentRedirect`, or `301`); archived → `301` to the replacement the curator picks when archiving, or `404` with similar works without one; unknown or never published → `404`.
  - A rename repoints older redirects to the newest slug (no chains); reusing an old slug deletes its redirect (no loops). Archiving drops the URL from the sitemaps.
  - Playwright asserts the raw HTTP status of each case in both locales.

| Data | Strategy | Invalidation |
|---|---|---|
| Catalog pages: home, listings, facet landings, product pages, collections, gallery walls, artists, journal, help, legal | Cached per locale with the tag of every document they render (`artwork:{id}`, `artist:{id}`, `collection:{id}`, `wall:{id}`, `scene:{id}`, `page:{slug}`, `global:{slug}`, `artworks`, `tags`), plus `pricing` wherever a price shows and `stock` wherever availability shows; a 1-day safety lifetime | Payload `afterChange`/`afterDelete` hooks call `revalidateTag` on publish; pricing saves revalidate `pricing` |
| Listing queries with filters, facet counts | Cached per normalized query key for 5 minutes; tags `artworks`, `tags`, and `pricing` for price sorts | Same |
| Price table (`/api/pricing/table`) | Cached, tag `pricing`; the lifetime ends at the next `startsAt` or `endsAt` of a bundle rule | Saving price rules, tiers, bundle rules or pricing settings |
| Material availability | Cached 5 minutes, tag `stock` | Stock movements |
| Search | Per request; CDN `s-maxage=60` (no personal data) | — |
| Cart, checkout, payment, account, track, saved, Studio data | Per request, `Cache-Control: private, no-store` | — |
| Open Graph images (`/api/og/*`) | Generated on demand, cached under a content-hash URL | New hash when the content changes |
| Media | R2 public bucket via CDN, immutable keys, `max-age=31536000, immutable` | A new upload is a new key |

- **Prices in cached pages** come only from the `pricing`-tagged loader, never from a direct query, so no page misses the tag.
- **The authoritative quote** (add-to-cart, checkout render, the order transaction) reads rules, tiers, bundle rules and settings from the database, never from a cache.
- **Listing sorts end with `id`:** `curator_rank, id` · `published_at desc, id desc` · price sorts on `fromPriceMinor`, a column the pricing service rewrites when rules, tiers or the artwork change (06).
- **`stock`** is revalidated only when an item's free stock runs out or comes back, not on every reservation.
- **Bulk changes** (CAT-05 imports, matrix edits) revalidate each tag once per batch. Broad tags (`artworks`, `pricing`) use stale-while-revalidate where the pinned Next.js supports it (`revalidateTag(tag, 'max')`).
- **The locale is in every cache key, through the URL.** Pages read it only from `[locale]`. Cached route handlers that return localized text (the search type-ahead, an OG image that ever carries text) take it in the path or query (`/api/search?locale=ar&q=…`) and never read `NEXT_LOCALE`, `Accept-Language` or `cookies()`. The only response that varies by cookie or `Accept-Language` is the `/` redirect (02 §4), which is never cached.
- **Static per locale.** The `[locale]` layout returns both locales from `generateStaticParams`, and layouts and pages call next-intl's `setRequestLocale(locale)` (or the installed version's equivalent); otherwise next-intl reads request headers and catalog pages render per request.
- **Client messages.** `NextIntlClientProvider` receives only the namespaces the client leaves use (`filters`, `pdp`, `cart`, `search`), not the full catalogs.
- **Nothing personal in cached HTML.** The header's cart count, saved states and P2 recommendations load from per-request endpoints in small client leaves.
- **Images:** Payload generates WebP renditions at upload (06 › Media). A custom `next/image` loader maps the requested width to the nearest rendition on the media CDN, so the catalog doesn't pay for on-demand image optimization.
- **Mutations:**
  - Cart, checkout, pricing, walls and uploads are route handlers under `/api`: they are used by client components and the Studio, and tested as HTTP.
  - Small form mutations (newsletter, profile, address book) are Server Actions.
  - Both validate with Zod and authorize in the data-access layer, then revalidate exactly the tags they change.

### Cart on the client

- The cart is server state in one client query (`['cart']`, TanStack Query). The header count, the drawer and the cart page all read it; no copy lives in a store, context or local storage.
- Quantity changes and removals are optimistic; adding is not (the button shows a pending state). One cart's mutations run one at a time, roll back on error and replace the query with the returned cart. A response whose `version` is older than the cached one is ignored.
- Other tabs refetch on a `BroadcastChannel('cart')` message; sign-in and sign-out refetch the cart.

### API conventions (`/api/*`)

- **One error shape** on every route, `application/problem+json`: `{ "status": 409, "code": "PRICE_CHANGED", "title": "…", "detail": "…", "requestId": "req_8f2c", "errors": [{ "field": "phone", "code": "INVALID_FORMAT", "message": "…" }] }`, plus named fields a code needs (`quote` for `PRICE_CHANGED`, `issues` for `WALL_INVALID`, `orderNumber` for `CART_ALREADY_ORDERED`). Codes are constants in `src/lib/api/errors.ts`; `title` and messages follow the page's locale, sent as `Accept-Language`.
- **Status codes:** 400 malformed JSON or unknown query parameters · 401 no session or token · 403 not allowed · 404 not found, also for another visitor's cart, order or design · 409 state conflicts (`PRICE_CHANGED`, `CART_CONVERTED`, `PIECE_UNAVAILABLE`, `REQUEST_IN_PROGRESS`) · 413 body too large · 422 failed validation (`VALIDATION_FAILED` with field errors, `WALL_INVALID`, `IDEMPOTENCY_KEY_REUSED`) · 429 `RATE_LIMITED` with `Retry-After` · 500 generic, with the request ID. Never 200 with an error.
- **Parsing:** write schemas are `.strict()`, so unknown fields (a price, a total) answer 422. JSON bodies are capped at 64 KB.
- **Responses:** writes return the changed resource (the whole cart; the order's next step).
- **Lists** (the Studio tray, swap candidates): `?limit=` (default 24, max 100) and an opaque `cursor`, sorted by a key ending in `id`; the response is `{ data, nextCursor }`.
- **Idempotency:** `Idempotency-Key` on order creation, payment attempts, add-wall-to-cart and share. Outside orders, keys live in `idempotency_keys` (`scope`, `key`, `requestHash`, `response`, `expiresAt`; unique `(scope, key)`), written in the same transaction as the effect and kept 24 hours. Same key and input return the stored response; a different input answers 422; one still running answers 409.
- **One wrapper:** `route()` (F-06) applies the `Origin` check, rate limit, parsing, session, error mapping and request ID to every handler.
- **Stability:** `/api/*` is internal and unversioned. Changes stay additive for one release, and clients ignore unknown fields and enum values. Middleware sets Vercel's `__vdpl` cookie on page loads of cart, checkout and Studio routes, because Next.js pins only its own requests, so their `fetch()` calls reach the deployment that served the page.
- **Inventory:** 02 §6 lists every custom route; none starts with a Payload collection slug.

## 5. Critical flows

### Place an order — `POST /api/checkout/orders`

1. **Input:** contact, address, payment method, `idempotencyKey` (generated when the checkout page loads) and `expectedTotalMinor` (the total the customer saw).
2. **Guards:** rate limit; risk rules (06 › §12); cash on delivery allowed for this zone, total and phone.
3. **One short transaction, with no network calls:**
   1. Lock the cart and re-quote with `priceCart()`.
   2. If the total differs from `expectedTotalMinor`, abort with `409 PRICE_CHANGED` and the new quote (D16).
   3. Redeem the promo atomically.
   4. Insert the order (number from the sequence), line snapshots, wall groups, the first payment row and an order event.
   5. Queue jobs (customer email, staff notification) and mark the cart converted.
4. **After commit:**
   - Card and wallet: create the Paymob payment for the attempt, store the provider's references and respond with the hosted-checkout URL.
   - InstaPay and cash on delivery: respond with the confirmation URL.
5. Set the order's access cookie (06 › Order `accessTokenHash`).

**Idempotency**
- `Idempotency-Key` is a UUID created once per checkout page view and reused for every retry of that submit, including after `409 PRICE_CHANGED`.
- The order stores the key and `idempotencyRequestHash` (SHA-256 of the parsed input without the key) in the same transaction.
- Same key, same input: `200` with the original response. For card and wallet that is the stored attempt's hosted-checkout URL; a replay creates the provider payment only if the attempt has none, never a second one.
- Same key, different input: `422 IDEMPOTENCY_KEY_REUSED` with the order number. The page says "Order #100245 was already placed" and links to it.
- A concurrent duplicate waits on the cart lock, then finds the order by key and replays it.
- The cart is the natural key: `orders.cart` is unique, and a converted cart answers `409 CART_ALREADY_ORDERED` with the order number, whatever the key.
- The Paymob call after commit has a 10-second timeout and no automatic retry. On a timeout or error the response still succeeds and sends the customer to the payment page to retry.

### Paymob webhook — `POST /api/webhooks/paymob`

1. Read the raw body. Verify Paymob's HMAC with the account's HMAC secret over the fields its documentation lists, using a constant-time comparison. Failures return `401` and count toward an alert.
2. Insert into `webhook-events` with `on conflict (provider, event_id) do nothing`. If the event already exists as `processed` or `ignored`, respond `200` and stop. If it exists as `received` or `failed`, process it again: processing is idempotent.
3. In one transaction:
   1. Find the attempt by its merchant reference.
   2. Check amount, currency and status.
   3. Update the attempt and the order's payment status, and transition the order (`pending → confirmed`) or record the failure.
   4. Queue the side effects.
   5. Set the event `processed`, or `ignored` with the reason.
4. If processing throws, roll back, mark the event `failed` with the error in a separate write, and respond `500` so the provider retries. Three failures of one event alert.
5. Respond `200` quickly; heavy work runs in jobs.

Out-of-order events never move a status backwards: a `failed` arriving after `paid` is logged and ignored. Refund callbacks update refund rows. The courier webhook (§5 below) follows the same five steps.

### Payment return — `/checkout/payment/{number}`

- The page reads the order on the server. If the attempt is still `pending`, the server queries Paymob's transaction status directly, with the same checks as the webhook. This covers a lost webhook.
- The page then polls `GET /api/checkout/orders/{number}/status` for up to 60 seconds (05 › §5.9). The query string Paymob appends to the redirect is never treated as proof.

### Retry or switch payment — `POST /api/checkout/orders/{number}/payments`

1. **Input:** `method` and an `Idempotency-Key` header. The order's access token is required.
2. **One transaction:** lock the order. Only a `pending` order with no `paid` attempt takes a new attempt, and not while it is `awaiting_verification`; otherwise `409 ORDER_NOT_PAYABLE`. Re-check the method's guards (COD cap, zone and phone; the attempt limit). Mark the open gateway attempt `cancelled`, insert the next attempt, set `paymentMethod` and `pendingStep`, and write an order event.
3. **After commit:** create the Paymob payment for card and wallet, and void the old one where Paymob allows it. The same key returns the same response.

**Money that arrives anyway**
- A verified success is always recorded. An attempt may go from `expired` or `cancelled` to `paid`, because money received is a fact; it never throws and is never ignored.
- If the order is still `pending`, the success confirms it as usual and cancels any later COD or InstaPay attempt.
- If the order is cancelled, or another attempt already paid, the order gets a payment event ("Paid twice" or "Paid after cancellation") and a refund request for that payment, and operations are alerted at once. Staff refund it, or reinstate a cancelled order.
- The expiry job expires the order's open attempts in the same transaction that cancels it.

### InstaPay receipt

1. `POST /api/uploads/receipt` with the declared type and size. The server checks the order, its state, its access token and the rate limit, then returns a presigned R2 `PUT` URL for the exact content type and length (≤ 10 MB). The URL expires after 5 minutes, and the key is `receipts/{orderId}/{uuid}`.
2. The browser uploads straight to R2. Vercel functions accept at most 4.5 MB request bodies, so files never pass through the app.
3. `POST /api/checkout/orders/{number}/receipt` with the key. The server:
   - checks the object's size;
   - reads its first bytes to verify the type (JPEG, PNG, WebP, PDF);
   - re-encodes images with sharp, which strips EXIF and location;
   - creates the `private-files` row and moves the order to `awaiting_verification`;
   - queues the staff notification.

### Courier webhook — `POST /api/webhooks/courier`

Verify the secret or signature, deduplicate in `webhook-events`, then map the courier status (adapter's status map). The service then:
- updates the shipment;
- transitions the order (`shipped`, `delivered`, `returned`);
- marks a COD payment `collected` on delivery;
- queues messages.

### Scheduled work

| Schedule | Job |
|---|---|
| Every minute | Run the jobs queue. A request that queues a job also triggers a run with `after()`, so emails don't wait for the cron. **Implemented (F-07) as a daily cron**, not every minute: this project's real Vercel account is Hobby, which rejects a cron more frequent than daily (a real failed deployment, not a guess). `after()` is unaffected and stays the real-time path on every request that enqueues a job; only a job whose `after()` run never completed waits for the daily catch-up instead of the next minute. See ADR 0003 and README D19 |
| Every 10 minutes | Status check for payment attempts pending longer than 10 minutes |
| Hourly | Expire holds (06 › §9 expiry rules) · poll tracking for shipments silent for 12 hours |
| Daily | Complete delivered orders past the claim window · archive artworks whose license expired · purge expired carts and files past retention · low-stock and license digests · reconciliation reminders |
| Weekly | Logical backup to a second provider (GitHub Actions) |

- Cron routes live under `/api/cron/*` and require the `CRON_SECRET` bearer token Vercel sends. Each run checks in with a Sentry cron monitor, so silence alerts.
- Cron schedules are in UTC, and Egypt observes daylight saving time. Jobs that must run at a local hour check `Africa/Cairo` time themselves.
- Every job is idempotent, has bounded retries with backoff and records its outcome.
- The runner route has a 60-second maximum duration. A run stops claiming jobs after 40 seconds, and every task's outbound calls use `AbortSignal.timeout` (10 s for email, 20 s for courier calls).
- `after()` runs only the jobs its own request queued, by ID; the minute cron runs everything else.
- Payload's PostgreSQL adapter claims jobs conditionally, so cron and `after()` runs may overlap safely. F-07 proves it with two parallel runners; no custom adapter.
- The minute cron releases jobs still `processing` 5 minutes after their claim, longer than any run can live, so they retry.
- Two queues: `critical` (order and payment emails, payment checks, courier bookings) runs before `default` (analytics, digests, exports).
- A task re-reads the order first and skips a message that is no longer true, such as "Pay now" after the order is paid.
- A job that exhausted its retries has a *Retry* action in the admin.

## 6. Payments

**Paymob (cards, wallets, instalments)**
- One provider payment per attempt: amount in piasters, EGP, the integration for card or wallet, billing data from the order, and merchant reference `{orderNumber}-{attemptNo}`. The notification URL is the webhook; the redirect is the payment return page.
- The customer pays on Paymob's hosted checkout, so card data never reaches our servers.
- An attempt is `paid` only from the verified webhook or a server-side status query whose amount, currency and reference match (06 › Payment).
- **Refunds** use Paymob's refund API against the original transaction, with an idempotency key, for no more than the refundable amount.
- **Instalments** appear only if enabled on the merchant account (P1 Could).
- Test keys in local and preview; live keys only in production.
- **Adapter:** `PaymentProvider { createPayment, getStatus, verifyWebhook, parseWebhook, refund }` in `src/lib/payments/adapters/paymob.ts`. A fake implements the same interface for tests. Contract tests replay recorded payloads: paid, failed, duplicate, out of order, refund.
- Field names and endpoints are checked against Paymob's current documentation during CHK-06; the adapter keeps them in one file.

**InstaPay (manual):** the reference is the order number, and the InstaPay address comes from `checkout-settings`. Staff verify transfers (07 › §5). A bank-statement import that suggests matches is P1 Should.

**Cash on delivery:** the courier collects the cash; remittance imports reconcile it (07 › §8). Refusals update phone records (06 › §12).

## 7. Shipping

- **`ShippingProvider`:** `createShipment(address, parcels, codAmount, reference)`, `getLabel`, `schedulePickup`, `track`, `cancel`, `listRemittances`, `verifyWebhook`, `parseWebhook`.
- The courier's statuses map onto ours in `adapters/{courier}/status-map.ts`, covered by contract tests with recorded payloads, and raw events are stored.
- Delivery zones and fees are ours (06 › Shipping zone), not the courier's quote, so the checkout price never depends on a live call.
- Labels arrive as PDFs, are stored privately and are printed from the admin. Preview environments use the courier's sandbox.

## 8. Notifications

| Email (CHK-11) | Trigger |
|---|---|
| Order placed, with method-specific next steps | Order created (if an email was given) |
| Payment received | Card or wallet paid; InstaPay verified |
| Transfer needs attention | InstaPay receipt rejected, with the reason |
| Order confirmed, with the dispatch date | COD order confirmed |
| On its way, with the tracking link | Shipped |
| Delivered: hanging map, care, damage window | Delivered |
| Sign-in link | Magic link requested |
| Confirm your subscription | Newsletter sign-up |

**Rules**
- Written in the order's language (the subscriber's for the newsletter), subject and preheader included.
- Arabic: `dir="rtl"` and `lang="ar"` on the root table and on every content block, with explicit `text-align: right`; two-column rows are ordered right to left in the markup. Gmail and others drop the attributes on `<html>` and `<body>`.
- Fonts: a system stack that covers Arabic (`Tahoma, Arial, 'Segoe UI', sans-serif`); a web font is optional.
- Order numbers, phone numbers, URLs and signed amounts sit in `<span dir="ltr">`; amounts and dates come from `src/lib/format`.
- Each email has a plain-text part. Rendering is checked in Gmail (web and Android), Apple Mail and Outlook, in both languages.
- No marketing in transactional mail.
- SPF, DKIM and DMARC are aligned on the sending domain. Test inbox placement in Gmail and Outlook in both languages.
- Every message is logged (template, recipient, provider ID, status) and shown on the order timeline.

**Customers without email** still get the confirmation page, the tracking page and the courier's own updates. WhatsApp closes that gap in P2.

**WhatsApp (P2)**
- Cloud API with pre-approved utility templates in Arabic and English: order placed, confirm your COD order (quick-reply buttons that confirm automatically), shipped, delivered with the hanging map.
- An explicit opt-in checkbox at checkout.
- Webhooks are verified with the app secret.
- Every message is logged, and there is a human hand-off to the support number.

## 9. Auth and security

### Trust boundary

| Source | Treated as | Rule |
|---|---|---|
| Browser: forms, query, cookies, local storage | Untrusted | Zod validation everywhere; prices and totals are never accepted; every ID is checked for ownership |
| Paymob, courier, WhatsApp callbacks | Untrusted until verified | Signature on the raw body, deduplication, amount and reference matching |
| Staff in the admin | Authenticated, permission-checked | A permission per action (07 › §2); audit log |
| Our database and buckets | Trusted for reads | Writes only through services |

### Customers (Better Auth, magic link)

- Links are single-use, expire after 15 minutes and are stored hashed.
- Requests are rate-limited and enumeration-safe: the response is the same whether or not the email exists.
- The session cookie is `HttpOnly`, `Secure` and `SameSite=Lax`. It rotates at sign-in, and sign-out revokes it on the server.
- Accounts link by verified email only (06 › Customer).

### Guests

- The cart, saved Studio designs (P2) and order access use random tokens in `HttpOnly` cookies, stored hashed in the database.
- Order pages need the order's token or the mobile number (as `/track`). Email links carry the token once and redirect to a clean URL.

### Staff (Payload)

- Lockout after 5 failed attempts for 10 minutes; 8-hour sessions; re-authentication for refunds above the threshold, role changes and erasure (07 › §1).
- **A second factor is required before launch.** ADM-01's ADR chooses between a maintained TOTP plugin for Payload and an identity-aware proxy in front of `/admin`.

### Authorization

- Default deny:
  - Payload access functions exist on every collection.
  - Custom routes check the permission and ownership in `queries.ts`.
  - Payload's public REST and GraphQL are closed for every personal or operational collection.
- **Tested for every resource:**
  - a second customer can't read the first customer's cart, order, design or receipt by changing IDs, numbers or tokens;
  - a low-privilege staff user is refused on every admin mutation, called directly.

### Web security

- **CSRF:** `SameSite=Lax` cookies plus an `Origin` check on state-changing route handlers. Server Actions get Next.js's origin check. `GET` never changes state.
- **Headers:**
  - HSTS (preload once stable), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`;
  - `frame-ancestors 'self'` for Payload's live preview;
  - a `Permissions-Policy` that allows the camera only on P2 photo pages.
- **Content Security Policy:**
  - Strict and nonce-based on dynamic routes (checkout, payment, account, track, Studio).
  - Cached catalog pages get a baseline policy: `object-src 'none'`, `base-uri 'self'`, allow-listed script, image and connect sources. Nonces would force every page to render per request.
- **Uploads:**
  - direct, presigned and size-bound (§5);
  - content verified by magic bytes; images re-encoded; SVG rejected;
  - random keys; private files only through 5-minute signed URLs after an authorization check.
  - Print masters upload from the admin straight to the private bucket.
- **Outbound requests** go only to allow-listed hosts (R2, Paymob, the courier, Resend, WhatsApp, Anthropic). The server never fetches a URL a user supplies.
- **Secrets:**
  - Vercel environment variables per scope; `.env.example` holds names only.
  - `src/lib/env.ts` validates them at boot, so a missing variable fails the deploy, not a request.
  - gitleaks scans the full history in CI. A leaked key is rotated at the provider first. Keys are separate per environment.
- **Dependencies:** a lockfile; Renovate weekly; the package-manager audit in CI blocks critical vulnerabilities.
- **Errors:** generic pages with a reference (the request ID); no stack traces or provider messages reach customers.

### Rate limits (starting values)

| Endpoint | Key | Limit |
|---|---|---|
| Magic link request | Email; IP | 3 per 15 min per email; 10 per 15 min per IP |
| Track order | IP; order number | 10 per 10 min per IP; 5 per 10 min per order |
| Place order | Cart; IP | 5 per 10 min |
| Payment attempts | Order | 5 per order (06 › §12) |
| Receipt upload | Order | 5 per hour |
| Promo code | Cart; IP | 10 per 10 min |
| Listing, search, pricing API | IP | 120 per minute |
| Contact, newsletter | IP | 5 per hour |
| Staff login | Account | Payload lockout |
| Cart changes (`/api/cart/*`) | Cart; IP | 60 per minute per cart; 600 per minute per IP |
| Add a wall to the cart | Cart | 10 per minute |
| Save or share a wall (P2) | Guest token or customer; IP | 30 per hour; 200 per hour per IP |
| Swap candidates | Cart or guest token; IP | 60 per minute; 600 per minute per IP |
| Order status polling | Order | 40 per minute. The page polls every 2 s, backs off to 5 s, and stops when hidden |
| Open Graph images | IP | 60 per minute; cached hits don't count |

Anonymous limits key on the cart or guest-token cookie when there is one. IP limits are a looser backstop, set high enough for a mobile carrier's shared address. The Upstash database is regional in Frankfurt, next to `fra1`. The limiter call has a 300 ms timeout; if Upstash is slow or down, limits fail open (logged; alert after 5 minutes), except magic-link and track-order requests, which fail closed.

## 10. Privacy and consent

- **Law:** Egypt's Personal Data Protection Law (No. 151 of 2020) and its executive regulations apply. Before launch, counsel confirms (**Q14**):
  - any licensing or registration obligations;
  - transfers of customer data to processors hosted outside Egypt (Vercel, Neon and others below);
  - consent wording;
  - retention periods.
- **Minimization:**
  - Checkout asks only for what delivery and payment need.
  - Analytics properties carry no names, phones, emails or addresses.
  - Ad platforms receive hashed identifiers, only after marketing consent.
- **Consent:**
  - Categories: essential, analytics, marketing.
  - PostHog, GA4 (consent mode) and the Meta Pixel load only after the matching choice.
  - Meta Conversions API purchase events are sent server-side only with marketing consent, deduplicated with the pixel by event ID.

| Data | Retention (confirm with counsel and the accountant: Q13, Q14) |
|---|---|
| Orders, payments, refunds, invoices | As tax and accounting law requires |
| Contact and address snapshots on orders | With the order; anonymized on erasure unless the law requires keeping them |
| InstaPay receipts | With the order, as payment evidence |
| Claim photos | 2 years after resolution (placeholder) |
| Wall photos (P2) | 30 days unless saved (04 › §13) |
| Carts | 30 days after the last activity |
| Webhook payloads | 180 days |
| Application logs | 30 days searchable |
| Magic-link tokens | 15 minutes, single use |

- **Erasure** (07 › §12) anonymizes the customer record and their order snapshots, keeps amounts and SKUs, deletes files not needed as evidence, removes the email from lists and asks PostHog to delete the person.
- **Processors** are named in the privacy policy: Vercel, Neon, Cloudflare, Paymob, the courier, Resend, Sentry, PostHog, Google, Meta, Upstash, and Anthropic (P2).

## 11. Performance

| Template | First-load JS (compressed) | LCP element |
|---|---|---|
| Home | ≤ 170 KB | Hero room photo; the composing pieces render after it |
| Listing and facet landing | ≤ 170 KB | Facet hero or the first row of cards |
| Product page | ≤ 170 KB | The `FramedArtwork` image (priority, never lazy) |
| Gallery wall | ≤ 170 KB | Reference scene |
| Cart and checkout | ≤ 170 KB | — (no third-party scripts) |
| Wall Studio (P2) | ≤ 300 KB, lazy-loaded | Wall render (04 › §19 explains the exception) |

- **Targets (p75, mobile, field data):** LCP ≤ 2.5 s · INP ≤ 200 ms · CLS ≤ 0.1 · TTFB ≤ 0.8 s.
- **Every image reserves its space.** Art always knows its aspect ratio from `resolveConfiguration()`.
- **Fonts:**
  - the UI pair (Plex Sans Arabic and Plex Sans) at two weights each, WOFF2, subset by script with `unicode-range`;
  - a display face only if F-05 chooses one, loaded only on Persuade pages;
  - metric-matched fallbacks; no layout shift on swap.
- **Third-party scripts** each have an owner and a reason. They load after consent and idle; none load on checkout.
- **Database:**
  - pooled connections; `statement_timeout` 5 s and `idle_in_transaction_session_timeout` 10 s for the app role;
  - no N+1 on list pages;
  - top queries checked with `EXPLAIN (ANALYZE, BUFFERS)` before launch (06 › §17).
- **Measurement:**
  - Lighthouse CI on pull requests for home, listing, product, gallery wall and checkout, in both languages, with these budgets;
  - field Web Vitals reported to PostHog with regression alerts;
  - manual checks on 4× CPU throttling and Slow 4G.

## 12. Observability

- **Logs:** one JSON line per event (pino) with `ts`, `level`, `msg`, `requestId`, `route`, `orderId`/`customerId` where relevant, and `durationMs`. They are sent through a Vercel log drain to a log service, kept 30 days searchable.
  - Never logged: tokens, OTPs, receipts, card data, full addresses or full request bodies of auth and payment endpoints.
  - Phones and emails are masked.
- **Request IDs:**
  - created at the first hop (`x-request-id`) and carried through AsyncLocalStorage;
  - added to logs, jobs, outbound calls and Sentry;
  - shown on error pages and stored on order events.
- **Sentry:** releases are the git SHA, with environment and source maps. Expected outcomes (declined cards, validation errors) are logged as warnings, not raised as errors.
- **Business signals:** orders placed by method, payments succeeded and failed by method, checkout started versus placed, COD confirmations, jobs queue depth.
- **Health:** `/api/health/live` (process) and `/api/health/ready` (database and R2 reachable), with no secrets in the response.
- **Uptime checks** run from outside Vercel on home, a product page, checkout entry, `/api/health/ready` and the admin login.

| Alert | Condition (starting values) | Owner | First action |
|---|---|---|---|
| Site down | Uptime check fails twice from two locations | Developer | Vercel status; promote the previous deployment |
| Error spike | Error rate above 2% for 5 minutes | Developer | Sentry issue; roll back if the release caused it |
| Payments failing | Card or wallet failure rate above 30% over 30 minutes (≥ 10 attempts) | Developer + operations | Paymob status; suggest other methods |
| No orders | None for 3 hours between 10:00 and 23:00 Cairo time | Owner | Place a test order end to end |
| Webhook signature failures | More than 5 in 10 minutes | Developer | Secrets rotation or an attack |
| Jobs backlog | More than 100 queued, or the oldest older than 15 minutes | Developer | Cron and the failing task |
| Jobs stuck | A job processing for more than 5 minutes | Developer | Release it; check the task's timeouts |
| Cron silent | A monitor misses its window | Developer | Re-run and inspect |
| Reconciliation | Unmatched items older than 3 days | Owner | Reconciliation screen |
| Domain or certificate | 21 days before expiry | Owner | Renew |

Every alert was test-fired before launch (QA-08). After an incident: a short written review (timeline, cause, fix, prevention), no blame.

## 13. Environments and delivery

| Environment | Data | Keys |
|---|---|---|
| Local | Docker PostgreSQL or a Neon development branch; development buckets; seed data (06 › §16) | Paymob test, courier sandbox, Resend test mode |
| Preview (per pull request) | A Neon branch per preview through the Neon–Vercel integration, seeded | Sandbox only; never a real customer message |
| Production | Production database and buckets | Live keys, production scope only |

**Environment variables** (names only; `.env.example` and `src/lib/env.ts` list them):
- **Database and Payload:** `DATABASE_URL` (pooled), `DATABASE_URL_UNPOOLED` (migrations), `PAYLOAD_SECRET`, `NEXT_PUBLIC_SITE_URL`.
- **Storage:** `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BUCKET`, `R2_PRIVATE_BUCKET`, `NEXT_PUBLIC_MEDIA_URL`.
- **Payments and shipping:** `PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_HMAC_SECRET`, `PAYMOB_INTEGRATION_CARD`, `PAYMOB_INTEGRATION_WALLET`, `COURIER_API_KEY`, `COURIER_WEBHOOK_SECRET`.
- **Email, auth and platform:** `RESEND_API_KEY`, `EMAIL_FROM`, `BETTER_AUTH_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `CRON_SECRET`.
- **Monitoring and analytics:** `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN` (CI only), `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`, `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_META_PIXEL_ID`, `META_CAPI_TOKEN`.
- **P2:** `ANTHROPIC_API_KEY`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`.

Only `NEXT_PUBLIC_*` values reach the browser, and those are publishable by design.

**Pipeline (GitHub Actions + Vercel)**

```
pull request:  install (pnpm, cached) → lint + types → unit + integration (PostgreSQL service)
               → Vercel preview (Neon branch) → Playwright smoke + axe + Lighthouse CI on the preview
merge to main: same checks → Neon backup branch → payload migrate (unpooled URL, lock_timeout)
               → trigger the production deploy (deploy hook) → post-deploy smoke → notify
```

- **Branches:** `main` is protected: changes arrive by pull request with required checks. Superseded runs are cancelled, and documentation-only commits skip the heavy jobs.
- **Migrations** are backward compatible with the running release: expand → migrate data → contract, across releases. Large indexes are built concurrently.
- **Rollback** is promoting the previous Vercel deployment, which is safe because of the migration rule. Releases are recorded by commit SHA in Sentry.
- **Backups:**
  - Neon point-in-time recovery;
  - a weekly encrypted logical dump and a weekly copy of the private bucket, both to a second provider;
  - a restore drill before launch and every quarter, with the recovery time recorded.
- **Domain:** one canonical host with 301 redirects. Email DNS (SPF, DKIM, DMARC) is set up for the sending domain.

## 14. Testing

| Level | Covers | Tool | Runs on |
|---|---|---|---|
| Unit | `resolveConfiguration` for every combination, `priceCart` (property-based), layout generators and validation, `format`, `normalize`, transition maps, permission matrix | Vitest, fast-check | Every push |
| Integration | Services against real PostgreSQL: idempotent order creation, concurrent promo redemption, concurrent refunds, stock reservation, webhook duplicates and order, access control per collection | Vitest + PostgreSQL | Every push |
| Contract | Paymob and courier adapters with recorded payloads: valid and invalid signatures, duplicates, out of order, refunds | Vitest | Every push |
| End to end | J1 with COD · J1 with card (Paymob sandbox on preview, fake in CI) · J2 with a swap and the wall discount · InstaPay upload and staff verification · track order · search in Arabic and English · COD confirmation in the admin · permission denial | Playwright: phone and desktop projects × `ar` and `en` | Pull requests to `main`, nightly |
| Accessibility | axe on every template in both languages (fails on serious and critical); keyboard-only checkout | `@axe-core/playwright` | Pull requests |
| Visual | Dev kit components and key templates in both directions; the `FramedArtwork` matrix must be identical in RTL | Playwright screenshots in the Playwright container | Pull requests |
| Performance | Budgets in §11 | Lighthouse CI | Pull requests |
| Tampering | Edited price or total, negative quantity, reused promo, another customer's cart, order, design or receipt, success URL without payment, replayed webhook | Integration + end to end | Pull requests |

**Rules**
- Selectors by role and accessible name; no fixed sleeps; each test creates its own data.
- A flaky test is a defect: quarantine within a day, fix or delete within a week.
- `pnpm test` runs everything locally, and the default pipeline stays under 10 minutes.

## 15. AI services (P2)

Load the `claude-api` skill before writing any AI code: it holds the current request shapes for structured outputs, thinking, prompt caching and batches. Everything lives server-side in `src/lib/ai` behind `AiClient`, using the official TypeScript SDK and `claude-opus-5-5` by default.

| Service | Input | Output (validated with Zod) | Fallback |
|---|---|---|---|
| Room analysis (AI-01) | A consented room photo, downscaled and EXIF-stripped in the browser, plus the chosen room type | `isRoom`, `roomType`, `wallColorHex?`, `palette[]`, `styleCues[]`, `light` (warm · cool · neutral), `furniture[]` with approximate widths, `confidence` | Ask the same questions as the quiz |
| Profile from the quiz (AI-02) | Five answers, plus the room analysis if any | Mood weights, rooms, palette, styles | Rule mapping of answers |
| Wall suggestions (AI-03) | Profile + up to 60 candidate artworks (IDs, tags, palettes, available sizes; no images) + templates | Three walls: template, items (artwork ID and configuration), and a reason in Arabic and English | Rule-based composer |
| Studio *Recommended* tray (AI-04) | Wall design + profile + candidates | Ranked IDs with short reasons | Rule scores |
| Catalog assistant (AI-05) | Display image + artist notes | Draft tags, alt text and story in both languages, for staff review, never published automatically | Manual entry |
| Back-catalog tagging (AI-06) | Untagged drafts, through the batch API | As AI-05 | — |

**Candidates** come from rule scoring (mood 0.35 · room 0.20 · color 0.25 · freshness 0.10 · diversity 0.10) over published works with available configurations only (D13).

**Guardrails**
- Every returned artwork ID must be in the candidate set, and every configuration must resolve; anything else is dropped, and too few valid items triggers the fallback.
- Timeouts with one retry. Refusals, timeouts and invalid output fall back to the rule-based results; the customer never sees an error page.
- No personal data in prompts: no names, phones or addresses. Photos show the room only; people in them are neither described nor stored.
- Per-visitor limits (5 room analyses per hour); results cached by an input hash.
- Effort and thinking are set explicitly per service, low for ranking and higher for room analysis, and tuned with evals.
- **Cost:** per-call cost is estimated from the current price list during AI-01, with a monthly budget alert. Shared instructions and the catalog snapshot use prompt caching.
- **Evals:**
  - a golden set (≥ 50 licensed or consented room photos, ≥ 50 quiz profiles);
  - checks: valid output, IDs within candidates, no artist twice in one wall, Arabic reviewed by the copywriter, no invented products;
  - runs in CI whenever a prompt or model changes.
- **Disclosure:** results say "Suggestions are generated with AI from our catalog." Photo analysis needs a consent checkbox, and Anthropic is named as a processor.
