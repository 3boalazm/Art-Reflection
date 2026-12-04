# 09 · MVP backlog

The build plan for P1 (premium e-commerce), with the P2 backlog and the P3 epics in outline. Each story is sized for one branch and one pull request. Its acceptance criteria are its test plan, and the Definition of Done (§3) applies to every story on top of them.

| | |
|---|---|
| Priorities | **Must:** launch needs it · **Should:** launch is better with it; first to move when a sprint runs over · **Could:** only with spare capacity |
| Sizes (indicative) | **S** up to 2 days · **M** 3–5 days · **L** 6–10 days, for one developer working with Claude Code, tests and review included |
| References | `06 §7` = section 7 of [06-data-model.md](06-data-model.md) · `Q5`, `D16` = the open questions and decisions in [README](README.md) |

## 1. How to work a story

1. Pick the next story whose dependencies are merged and whose blocking questions are answered, or whose seed placeholder the owner has accepted for now.
2. Start the session: *"Implement story PDP-02. Read CLAUDE.md and every spec the story lists first."*
3. Run `azm route "<story title>" --stack next,pg` and load the packs it suggests, starting with the epic's packs in §4.
4. Where the logic is pure (pricing, layout, transitions), write the tests from the acceptance criteria first.
5. Before opening the pull request:
   - the project's checks pass;
   - `azm check <changed paths> --sev P2` leaves no open P0 or P1 finding;
   - the preview has been looked at on a phone width in Arabic and English.
6. When the build must differ from the blueprint, change the blueprint in the same pull request and log the decision in README.

## 2. Definition of Ready

A story can start when:
- its specs exist and its acceptance criteria can be tested;
- its dependencies are merged;
- every question that blocks it is answered, or the owner has accepted the seed placeholder for now (06 §16);
- for UI stories, the composition exists in 05 and the tokens in `DESIGN.md` (proposed values are fine before F-05 closes);
- its message keys exist in both languages, with draft Arabic marked for the copywriter (QA-06).

## 3. Definition of Done (every story)

| Area | Done means |
|---|---|
| Behavior | Every acceptance criterion passes on the preview deployment |
| Tests | Unit and property tests for pure logic; integration tests against PostgreSQL for services; Playwright on phone and desktop × `ar` and `en` for the flows touched. No skipped or flaky tests |
| Bilingual and RTL | No hard-coded user-facing strings; both message files complete; logical CSS only; physical renders unmirrored (D14); Western digits through `src/lib/format` (D07) |
| Accessibility | axe finds no serious or critical issue; the keyboard path works; focus is visible; labels and alt text present (05 §9) |
| Performance | Lighthouse CI budgets hold for the templates touched (08 §11); images sized; no new layout shift |
| Security | Zod validation at the boundary; permission and ownership checked in the data layer; prices never taken from the client; new public mutations rate-limited; no secrets in code |
| Privacy | No personal data in logs, analytics or URLs; new personal data has a retention rule (08 §10) |
| Data | Migrations backward compatible (expand → migrate → contract); invariants held by database constraints, not only code; seeds updated |
| Observability | Errors reach Sentry with the request ID; a new failure mode has a log event and, if customers feel it, an alert (08 §12) |
| Review | Pull request reviewed; `azm check` clean of P0 and P1; blueprint and ADRs updated where behavior changed |

## 4. Epic map

| Epic | Name | Stories | Phase | azm packs to load first |
|---|---|---|---|---|
| E00 | Foundation | F-01 – F-07 | P1 | `azm-be-architecture` · `azm-be-devops` · `azm-be-database` · `azm-be-observability` · `azm-be-security` |
| E01 | Design system | DS-01 – DS-05 | P1 | `aboalazm-uiux-os` · `azm-fe-styling-system` · `azm-fe-i18n-rtl` · `azm-fe-accessibility` |
| E02 | Catalog and media | CAT-01 – CAT-06 | P1 | `azm-be-database` · `azm-be-integrations` · `azm-fe-performance` |
| E03 | Configuration, pricing and materials | PRC-01 – PRC-07 | P1 | `azm-be-commerce-payments` · `azm-be-database` |
| E04 | Discovery | DSC-01 – DSC-07 | P1 | `azm-fe-react-next` · `azm-fe-seo` · `azm-fe-state-data` · `azm-be-caching-scale` |
| E05 | Product page | PDP-01 – PDP-07 | P1 | `aboalazm-uiux-os` · `azm-fe-performance` · `azm-fe-seo` · `azm-fe-forms` |
| E06 | Gallery walls | GW-01 – GW-07 | P1 | `azm-be-architecture` · `azm-be-api` · `azm-fe-testing` |
| E07 | Cart, checkout and payments | CHK-01 – CHK-12 | P1 | `azm-be-commerce-payments` · `azm-be-security` · `azm-be-integrations` · `azm-be-api` · `azm-fe-forms` |
| E08 | Accounts | ACC-01 – ACC-04 | P1 Should | `azm-be-auth` · `azm-fe-forms` |
| E09 | Content, SEO and measurement | CNT-01 – CNT-09 | P1 | `aboalazm-uiux-os` · `azm-fe-seo` · `azm-fe-motion` |
| E10 | Admin and operations | ADM-01 – ADM-11 | P1 | `azm-be-auth` · `azm-be-commerce-payments` · `azm-be-integrations` · `azm-be-observability` |
| E11 | Quality and launch | QA-01 – QA-08 | P1 | `azm-fe-testing` · `azm-fe-accessibility` · `azm-fe-performance` · `azm-be-security` · `azm-be-devops` |
| E12 | Wall Studio | ST-01 – ST-20 | P2 · P2.1 | `azm-fe-state-data` · `azm-fe-motion` · `azm-fe-accessibility` · `azm-fe-performance` |
| E13 | Find your reflection and AI | AI-01 – AI-06 | P2 | the `claude-api` skill · `azm-be-integrations` · `azm-be-security` |
| E14 | Frame your photo | CU-01 – CU-04 | P2 | `azm-be-integrations` · `azm-be-security` |
| E15 | Engagement | ENG-01 – ENG-04 | P2 | `azm-be-integrations` · `azm-fe-seo` |
| E16+ | Ecosystem | outline only (§8) | P3 | — |

## 5. P1 stories

### E00 · Foundation

#### F-01 · Repository, app skeleton and conventions
Must · M · **Specs:** 08 §1, §3, §13 · `CLAUDE.md` · **Depends on:** Q1
- [ ] One Next.js (App Router) + Payload 3 app in TypeScript `strict`, managed with pnpm. The Next.js version is pinned to the one Payload supports.
- [ ] Folders as in 08 §3. `eslint-plugin-boundaries` fails the build when a pure `src/lib` module imports Next.js, Payload or an SDK, or when a route imports an adapter directly.
- [ ] `src/lib/env.ts` validates every variable with Zod at boot. `.env.example` lists names only, and a missing variable fails the deploy.
- [ ] ADRs 0001–0007 in `docs/adr/`: stack, customer/staff auth split (D18), jobs as outbox (D19), direct uploads, caching model, search in PostgreSQL, rate-limit store.
- [ ] Pull-request CI: install (cached), lint, typecheck, unit tests, gitleaks over the full history, and a dependency audit that blocks critical issues. Renovate runs weekly.
- [ ] `CLAUDE.md` › Commands lists the real scripts.

#### F-02 · Locales, routing and messages
Must · M · **Specs:** 02 §4 · 05 §3, §8 · D06 · **Depends on:** F-01, Q2
- [ ] Every customer page lives under `/ar` or `/en` (next-intl). `/` answers `307` using the `NEXT_LOCALE` cookie, then `Accept-Language`, then the default from Q2.
- [ ] `<html lang dir>` follows the locale; the language link keeps path and query.
- [ ] Messages live in `src/messages/{en,ar}.json` as ICU. A test covers the six Arabic plural forms, and CI fails when a key is missing from either file. The test renders every plural message in `ar` with 0, 1, 2, 3, 11, 100 and 103, and fails on any character in U+0660–U+0669.
- [ ] A lint rule flags literal user-facing text in components.
- [ ] The routing rules of 02 §4: lowercase redirects, no trailing slash, reserved slugs refused.
- [ ] Tests: `/shop?sort=newest` with `Accept-Language: ar` → `307` to `/ar/shop?sort=newest`; `/en/shop` with an `ar` cookie stays `200` in English; the redirect is `private, no-store`.

#### F-03 · Environments and infrastructure
Must · M · **Specs:** 08 §1, §13 · **Depends on:** F-01, Q1
- [ ] A Vercel Pro project with functions in `fra1`, and Neon PostgreSQL 16 in Frankfurt with a branch per preview through the Neon–Vercel integration. Both providers' current region lists are checked and recorded in the stack ADR.
- [ ] R2: a public bucket behind `media.{domain}` and a private bucket. CORS allows direct uploads from the site's origins only.
- [ ] Upstash Redis, Sentry (releases = git SHA, with source maps), the log drain and external uptime checks are connected.
- [ ] Preview deployments are seeded automatically. Production deploys only after migrations (08 §13 pipeline).
- [ ] One canonical host with `301` redirects; HSTS on.

#### F-04 · Database conventions, migrations and seeds
Must · M · **Specs:** 06 §1, §16, §17, §18 · **Depends on:** F-01, F-03
- [ ] Payload migrations are committed. Hand-written migrations add what Payload doesn't create: CHECK constraints, `unique nulls not distinct`, partial indexes, the order-number sequence from 100001, and `pg_trgm`.
- [ ] The app's database role has `statement_timeout` 5 s and `idle_in_transaction_session_timeout` 10 s. Migrations run on the unpooled URL with a `lock_timeout`.
- [ ] An idempotent seed script loads 06 §16 and a sample catalog; running it twice changes nothing.
- [ ] An audit-log collection and a helper that every staff mutation uses (06 §18).

#### F-05 · Direction phase: brief, tokens and `DESIGN.md`
Must · M (design) · **Specs:** 01 › Design intake · 05 §2 · `aboalazm-uiux-os` §1–3 · **Depends on:** Q11
- [ ] The intake is confirmed with the owner, and each reference is studied with a short digest of what we take and what we leave.
- [ ] If no brand exists, `aboalazm-brand-os` produces the logo and core identity first (Q11).
- [ ] Three directions are presented, and one is approved in writing.
- [ ] `.design/brief.md` and `DESIGN.md` are written: palette with roles and tested contrast pairs; type (Plex Sans Arabic + Plex Sans, and the display-face decision); space, radius, elevation and motion tokens.
- [ ] The proposed values in 05 §2 are confirmed or replaced, and 05 is updated in the same pull request.

#### F-06 · Observability and security baseline
Must · M · **Specs:** 08 §9 (Web security, Rate limits), §12 · **Depends on:** F-03
- [ ] pino JSON logs carry a request ID through AsyncLocalStorage. Redaction masks phones and emails and drops the never-log fields, with a test.
- [ ] Sentry on server and client. Declined cards and validation errors are warnings, not errors.
- [ ] `/api/health/live` and `/api/health/ready` (database and R2), with no secrets in the response.
- [ ] The security headers of 08 §9, a baseline CSP on cached pages, and a nonce CSP helper for dynamic routes.
- [ ] A rate-limit helper with the keys and limits of 08 §9 that answers `429` with `Retry-After`, and an `Origin` check helper for state-changing route handlers.

#### F-07 · Jobs queue, outbox and scheduled work
Must · M · **Specs:** 08 §5 (Scheduled work) · D19 · **Depends on:** F-04, F-06
- [ ] Jobs are enqueued in the same transaction as the state change they follow; a rolled-back transaction leaves no job (integration test).
- [ ] Vercel Cron triggers the runner every minute, and `after()` triggers it on the request that enqueued work.
- [ ] Every task is idempotent, with bounded retries and backoff, and records its outcome. Failed jobs are visible in the admin.
- [ ] `/api/cron/*` requires the `CRON_SECRET` bearer token, and each schedule checks in with a Sentry cron monitor.
- [ ] Jobs bound to a local hour check `Africa/Cairo` time themselves.

### E01 · Design system

#### DS-01 · Tokens, theme and fonts
Must · M · **Specs:** 05 §2, §3 · `DESIGN.md` · **Depends on:** F-02; F-05 for final values
- [ ] `src/styles/tokens.css` is generated from `DESIGN.md`, and Tailwind reads the variables. Lint refuses raw colors outside the tokens.
- [ ] Plex Sans Arabic and Plex Sans through `next/font`: two weights each, WOFF2, subset by script with `unicode-range`, metric-matched fallbacks.
- [ ] A unit test asserts that every text and control token pair meets WCAG AA.
- [ ] A dev kit page, not built in production, shows tokens and components in both directions.

#### DS-02 · Actions and form controls
Must · M · **Specs:** 05 §4 (Foundations), §7, §9 · **Depends on:** DS-01
- [ ] The Foundations components from `Button` to `Spinner` (05 §4), each with hover, active, focus-visible, disabled and loading states. Loading keeps the label.
- [ ] `PhoneField` accepts Arabic-Indic digits and the `+20`, `0020` and `20` prefixes, validates `^01[0125]\d{8}$` and returns E.164.
- [ ] Inputs are at least 16px on phones; primary touch targets 44px; labels visible; errors linked with `aria-describedby`.
- [ ] Screenshot tests in both directions; axe clean.

#### DS-03 · Overlays, navigation and page scaffolding
Must · L · **Specs:** 02 §2 · 05 §4 (Layout and navigation), §5.11 · **Depends on:** DS-02, F-02
- [ ] `Dialog`, `Drawer`, `BottomSheet`, `Popover`, `Tabs`, `Accordion` and `Carousel` (no autoplay). Each is labeled; modal ones trap focus; Esc closes; focus returns to the trigger.
- [ ] `SiteHeader`, `MegaMenu` (keyboard navigable), `MobileNav` (from the inline-start edge), `Footer`, `LocaleSwitch`, `Breadcrumbs` with `BreadcrumbList`, `PageHeader`, `Section` and `WhatsAppLink`.
- [ ] The header's cart count is fetched per visitor and announced in a live region; cached HTML holds no personal data.

#### DS-04 · `FramedArtwork` and `ArtImage`
Must · L · **Specs:** 05 §5.1 · 06 §10 · 08 §4 · **Depends on:** DS-01, PRC-01, CAT-03
- [ ] Renders any resolved configuration with the layers of 05 §5.1, in `fit` or `scale` sizing, and reserves its aspect ratio (no layout shift).
- [ ] Screenshot matrix: the 39 valid configurations in both orientations, identical in `ar` and `en` (D14).
- [ ] `ArtImage` never crops, shows a low-quality placeholder, requires `sizes` and uses the rendition loader.
- [ ] Frame and mount appearance come from data: final profiles (Q4) replace the seeds without code changes.

#### DS-05 · Formatting, states and accessibility utilities
Must · M · **Specs:** 05 §3, §7, §8 · D07 · **Depends on:** DS-01, F-02
- [ ] `src/lib/format`, unit-tested in both locales:
  - prices in EGP with Western digits in both locales;
  - dimensions in cm with one decimal ("46 × 63.4 cm");
  - dates in `Africa/Cairo`;
  - order numbers (`#100245`);
  - plural-aware counts.
- [ ] The `Price`, `Dimension`, `DateText` and `Bdi` wrappers.
- [ ] `EmptyState`, `ErrorState`, 404 (search and a curated rail) and 500 (with the request ID as a reference).
- [ ] `LiveRegion`, `VisuallyHidden`, `SkipLink`.

### E02 · Catalog and media

#### CAT-01 · Artists, tags and collections
Must · M · **Specs:** 06 §3 (Artist, Tag, Art collection) · 07 §9 · **Depends on:** F-04, F-02
- [ ] Localized collections with drafts and versions. The taxonomy seed (06 §16) loads with Arabic names.
- [ ] Each tag has a type (mood, room, style, color, subject), an intro and hero for its landing, and synonyms per language that feed search.
- [ ] Slugs are ASCII kebab-case and unique per type, and reserved words are refused. Changing a published slug writes a `301`.
- [ ] Publishing revalidates the cache tags of 08 §4.

#### CAT-02 · Artworks and the publish checklist
Must · L · **Specs:** 06 §3 (Artwork) · 07 §9 (Artwork editor) · 03 A1 · **Depends on:** CAT-01, CAT-03, PRC-01
- [ ] The artwork fields of 06, including code, orientation, palette, `searchText`, and `availableSizes` derived from the master's pixels against `minMasterPx`.
- [ ] Publishing is refused until the checklist passes:
  - title, alt text and story in both languages;
  - a display image, and a master at the needed resolution;
  - at least one available size;
  - mood and room tags;
  - valid rights (CAT-04).
- [ ] Live preview in the admin, in both locales.
- [ ] Archiving a work never changes past orders (line snapshots).

#### CAT-03 · Media pipeline and private files
Must · M · **Specs:** 06 §3 (Media, Private files) · 08 §4, §9 (Uploads) · **Depends on:** F-03
- [ ] Public uploads produce WebP renditions from 320 to 2560 px under immutable keys, plus a placeholder and the dominant palette.
- [ ] Print masters, receipts, claim photos and labels live in the private bucket. They are served only by 5-minute signed URLs after a permission check.
- [ ] Admin uploads go straight to R2; no file passes through a function body.
- [ ] SVG is refused, and types are checked by magic bytes.

#### CAT-04 · Rights and licenses
Must · M · **Specs:** 06 §3 (Artist, Artwork) · 07 §9 · **Depends on:** CAT-02, Q9
- [ ] Rights type (in-house, licensed, public domain), license dates and territory, royalty rate in basis points, and the contract as a private file.
- [ ] Publishing is refused without valid rights. The curator is alerted 30 days before a license ends, and a daily job archives works whose license has ended.
- [ ] Royalty rates feed the royalty statement (ADM-08).

#### CAT-05 · Bulk import
Must · M · **Specs:** 07 §9 (Bulk import) · **Depends on:** CAT-02, CAT-04
- [ ] A CSV or XLSX template with both languages; images are matched by file name from a staging folder in R2.
- [ ] Idempotent by artwork code: a re-import updates and never duplicates. A dry run reports row by row.
- [ ] Imported works arrive as drafts; publishing still runs the checklist.

#### CAT-06 · Room scenes and calibration
Must · M · **Specs:** 05 §5.3 · 06 §5 (Room scene) · 07 §9 (Room scenes) · **Depends on:** CAT-03, DS-04, Q12
- [ ] The calibration tool records `pxPerMm`, anchor, furniture, free wall and light tint, with who calibrated the scene and when.
- [ ] Verification places a test frame of known size. A scene can't be published until a curator confirms it matches the reference.
- [ ] At least three real scenes are calibrated before launch. Development placeholders are marked `dev only` and are never published.

### E03 · Configuration, pricing and materials

#### PRC-01 · Sizes, frames, mounts and `resolveConfiguration()`
Must · M · **Specs:** 06 §4, §10 · D08, D09, D17 · **Depends on:** F-04, Q4
- [ ] `print-sizes`, `frame-profiles` and `mount-options` with the seeds of 06: face 25 mm, rebate 5 mm, depth 30 mm; mount overlap 4 mm.
- [ ] `resolveConfiguration()` is pure and returns the typed errors of 06 §10: `SIZE_NOT_AVAILABLE`, `MOUNT_REQUIRES_FRAME`, `FRAME_INACTIVE`, `MOUNT_INACTIVE`, `OVERSIZE`.
- [ ] Tests cover the full size table in 06 §10, including the worked example: A3 + OAK + WHITE gives outer 460 × 634 mm, parcel M and SKU `AR-0142-A3-OAK-MW`.
- [ ] Property tests:
  - the visible window never exceeds the print;
  - framed outer = sight + 2 × face width;
  - the parcel class follows the longest outer side.

#### PRC-02 · Price matrix, tiers and the price table
Must · M · **Specs:** 06 §4 (Pricing tier, Price rule) · D03, D16 · **Depends on:** PRC-01, Q5
- [ ] `price-rules` with `unique nulls not distinct (size, frame, mount)` and the check that a mount needs a frame.
- [ ] Tiers are multipliers in basis points (seeds 10000 · 12000 · 15000), with rounding to EGP 10 by default.
- [ ] A configuration without an active price is unavailable, never free.
- [ ] `GET /api/pricing/table` is cached with the `pricing` tag and revalidated when rules, tiers or settings change.

#### PRC-03 · Cart pricing and the wall discount
Must · M · **Specs:** 06 §4 (Wall bundle rule), §11 · 04 §9 · **Depends on:** PRC-02, PRC-07
- [ ] A pure `priceCart()` returns lines, wall groups, discounts, delivery, fees and total, in piasters.
- [ ] The wall discount applies the best active rule whose minimum of framed pieces in the group is met (seeds 3+ 5%, 5+ 8%, 7+ 10%). It is rounded to 100 piasters and allocated to lines by largest remainder.
- [ ] The example in 06 §11 is a test: subtotal 7,600, wall discount −285, Cairo delivery 120, total 7,435.
- [ ] Property tests: allocations add up exactly; no line goes negative; total = subtotal − discounts + delivery + fees.

#### PRC-04 · Materials, BOM and availability
Must · M · **Specs:** 06 §8 (Stock) · 07 §11 · **Depends on:** PRC-01, F-04
- [ ] `bomFor()` returns the SKUs of 06 §8 for every configuration (snapshot tests).
- [ ] Reservation is one atomic statement per item and writes the ledger in the same transaction. A concurrency test never ends with `reserved > on_hand`.
- [ ] Short materials never refuse an order: the job waits as `awaiting_materials` and the promised lead time extends.
- [ ] Availability per configuration (`standard` or `extended`) is cached for 5 minutes under the `stock` tag.

#### PRC-05 · Promo codes
Must · M · **Specs:** 06 §4 (Promo code) · **Depends on:** PRC-03
- [ ] Types `percent`, `fixed` and `free_shipping`, with:
  - validity dates and a minimum subtotal;
  - per-code and per-phone limits;
  - scope `all`, or chosen collections or artworks.
- [ ] A code doesn't combine with the wall discount unless it says so: otherwise it applies only to lines outside discounted wall groups.
- [ ] Redemption is atomic at order creation, so the limit is never exceeded (concurrency test). Cancelling an order releases it.

#### PRC-06 · Promo code at cart and checkout
Must · S · **Specs:** 05 §4 (`PromoCodeField`) · **Depends on:** PRC-05, CHK-02
- [ ] Applying a code shows the saving, or the exact reason it can't apply: expired, minimum not met, not combinable, used up.
- [ ] The code is re-validated on every quote; attempts are limited to 10 per 10 minutes per cart and IP.

#### PRC-07 · Shipping zones and delivery fees
Must · M · **Specs:** 06 §4 (Shipping zone), §15 · **Depends on:** F-04, Q7
- [ ] Each of the 27 governorates belongs to exactly one active zone (checked on save).
- [ ] Per zone (seeds in 06 §16):
  - a fee per order;
  - one large-parcel surcharge when any piece ships as class L;
  - a free-delivery threshold, applied after discounts;
  - transit days;
  - whether COD is available.
- [ ] The delivery estimate is the dispatch date plus the zone's transit days on courier working days, shown as a date range.

### E04 · Discovery

#### DSC-01 · Shop listing, filters and sort
Must · L · **Specs:** 02 §3–5 · 05 §5.4, §5.5 · 06 §17 · **Depends on:** DS-03, DS-04, CAT-02, PRC-02
- [ ] `/shop` filters by mood, room, style, color, size, orientation and artist, and sorts by curated, newest and price. State lives in the query (02 §4).
- [ ] Facet counts; *Show more* is a real link to `?page=N+1` that the client enhances in place; the result count is announced.
- [ ] Cards show "From" with the cheapest framed price.
- [ ] Parameters follow 02 §5 › Canonical and parameters, with one test per parameter type.
- [ ] The listing's query count stays flat as the catalog grows (no N+1), and its queries use the indexes of 06 §17.
- [ ] Should: `/shop/new`.

#### DSC-02 · Mood and room landings
Must · M · **Specs:** 02 §3, §5 · 05 §4 (`FacetHero`, `MoodTile`, `RoomTile`) · **Depends on:** DSC-01
- [ ] `/shop/mood/{value}` and `/shop/room/{value}` with the tag's hero, a title and description per locale (a new `seo` group on tags, 06), and an intro of two or three sentences written natively in each language; five mood tiles and five room tiles.
- [ ] Before writing the Arabic, the copywriter checks what people search (autocomplete, competitors, marketplaces; Search Console after launch) and uses the main variants naturally, such as لوحات / تابلوهات and إطار / برواز.
- [ ] A landing is indexable, has hreflang alternates and is in the sitemaps only when its intro exists in both languages and it shows at least 6 published works (starting value); otherwise it renders with `noindex,follow` and stays out of the sitemaps. A landing with no published works answers `404`.

#### DSC-03 · Style and color landings
Must · S · **Specs:** 02 §3, §5 · **Depends on:** DSC-02
- [ ] `/shop/style/{value}` and `/shop/color/{value}` on the same template, with the same content and indexing rules.

#### DSC-04 · Collections
Must · M · **Specs:** 02 §3 · 05 §4 (`CollectionCard`, `CollectionHero`) · **Depends on:** DSC-01
- [ ] `/collections` and `/collections/{slug}`: the editorial point of view, and the works in the curator's order.

#### DSC-05 · Artists
Must · M · **Specs:** 02 §3 · 05 §4 (`ArtistCard`, `ArtistHero`) · **Depends on:** DSC-01, CAT-04
- [ ] `/artists` and `/artists/{slug}` (Read mode), with the artist's story and works.

#### DSC-06 · Search
Must · M · **Specs:** 06 §13 · 05 §4 (`SearchOverlay`) · **Depends on:** DSC-01
- [ ] The Arabic normalization of 06 §13 plus `pg_trgm`, and tag synonyms. Both languages are searched whatever the interface language.
- [ ] A type-ahead overlay and `/search?q=` (`noindex`). An empty result suggests moods and collections.
- [ ] 120 requests per minute per IP; responses cacheable for 60 s at the CDN.

#### DSC-07 · Saved pieces
Should · S · **Specs:** 05 §4 (`SaveButton`, `SavedGrid`) · 06 §6 (Saved items) · **Depends on:** DSC-01
- [ ] Guests save in local storage. On sign-in the list merges into `saved-items` without duplicates.
- [ ] `/saved` (`noindex`) with *Add to cart*.

### E05 · Product page

#### PDP-01 · Product media
Must · M · **Specs:** 05 §4 (`ProductMedia`), §6 (Product page) · **Depends on:** DS-04
- [ ] Tabs *Framed · In a room · Details*; a swipeable carousel on phones with "2 of 4" labels.
- [ ] The framed image is the LCP element: priority, never lazy.
- [ ] Should: full-screen zoom of the artwork.

#### PDP-02 · Configurator, price and buy bar
Must · L · **Specs:** 05 §5.2 · 02 §4 · 03 J1 · **Depends on:** PDP-01, PRC-02, CHK-01
- [ ] Size, frame and mount live in the URL (`?size=A3&frame=OAK&mount=WHITE`, defaults omitted, `frame=none` for unframed). An invalid combination is corrected with a short note.
- [ ] The final framed size sits beside the print size: A2 with a black frame shows "46 × 63.4 cm".
- [ ] The price comes from the price table. *Add to cart* calls the cart API and opens the drawer.
- [ ] On phones, `StickyBuyBar` appears once the main button scrolls away. `SizeGuideDialog` shows A4, A3 and A2 framed, to scale above a 220 cm sofa.

#### PDP-03 · Lead time
Must · S · **Specs:** 05 §4 (`LeadTime`) · 03 J1 · **Depends on:** PDP-02, PRC-04, Q3
- [ ] "Made to order — ships in N days", computed from production settings, capacity and material availability.

#### PDP-04 · View in a room
Must · M · **Specs:** 05 §5.3 · D12 · **Depends on:** CAT-06, DS-04, Q12
- [ ] The chosen configuration renders at true scale in each published scene; switching scenes keeps it.
- [ ] Never mirrored in RTL; the scene's free wall is respected.
- [ ] Use of the room preview is recorded as an analytics event (CNT-09), so its link to add-to-cart can be measured (01 › Success measures).

#### PDP-05 · Story, artist and details
Must · S · **Specs:** 05 §4 (`StoryBlock`, `ArtistBlock`, `DetailsAccordion`) · **Depends on:** PDP-01
- [ ] The story on the editorial surface; the artist; paper, print, frame, glazing, care, delivery and returns details.

#### PDP-06 · Walls and pairings
Must · S · **Specs:** 05 §4 (`AppearsInWalls`, `PairsWellWith`) · 06 §14 · **Depends on:** GW-02, GW-03
- [ ] A rail of the published gallery walls that contain this piece, and a rail of curated pairings. Empty rails are hidden.

#### PDP-07 · Product SEO and sharing
Must · S · **Specs:** 02 §5 · 08 §4 (Open Graph images) · **Depends on:** PDP-02, CNT-08
- [ ] JSON-LD in the page's language, rendered on the server: `Product` (also typed `VisualArtwork`) with `name`, `description`, `image` (the framed render and the flat artwork), `sku` of the default configuration (`AR-0142-A3-OAK-MW`), `brand` ART Reflection and `artist` linking the artist page.
- [ ] One `Offer` for the default configuration shown at the canonical URL: `price` as a plain decimal from piasters (`"1900.00"`, never `formatMoney` output), `priceCurrency` `EGP`, `availability` `MadeToOrder` (checked against Google's supported values when built), `url` = the locale's canonical. Shipping and return details follow once Q7 and Q8 are answered. A test asserts the JSON-LD price equals the visible price.
- [ ] `BreadcrumbList` with names in the page's language and locale URLs; the trail uses the artwork's first mood, so it is stable.
- [ ] No rating markup until real reviews exist (ENG-02).
- [ ] The canonical is the bare `/art/{slug}`, with hreflang alternates for both languages.
- [ ] An Open Graph image of the framed piece under a content-hash URL.

### E06 · Gallery walls

#### GW-01 · Layout engine
Must · L · **Specs:** 04 §3, §6, §8 · **Depends on:** PRC-01
- [ ] `generateLayout`, `anchorGroup`, `validateDesign` and `suggestFit` are pure functions in `src/lib/layout`.
- [ ] All ten templates generate. The salon generator is deterministic: same input, same output.
- [ ] Every validation code of 04 §8 has English and Arabic messages; a design has at most 20 pieces.
- [ ] Property tests:
  - generated layouts never overlap;
  - a group that fits stays inside the wall;
  - the minimum wall width is the group's width plus 20 cm on each side.

#### GW-02 · Wall renderer
Must · M · **Specs:** 04 §1, §3 · 05 §4 (`WallRenderer`, `WallThumbnail`) · **Depends on:** GW-01, DS-04
- [ ] Renders a `WallDesign` on a wall color or inside a room scene, with the same scale math as `FramedArtwork`. Never mirrored.
- [ ] Thumbnails for cards, and an Open Graph image route for walls.

#### GW-03 · Gallery wall authoring
Must · M · **Specs:** 07 §9 (Gallery walls) · 03 A2 · **Depends on:** GW-02, CAT-02
- [ ] Curators compose a wall from a template, artworks and default configurations, and preview it in the renderer. They then set the discount mode, reference scene, photos and SEO, and publish.
- [ ] Publishing is refused if a piece is unpublished or unavailable, or the design fails validation.
- [ ] When a piece of a published wall becomes unavailable, the wall is flagged for the curator and can't be bought until fixed.

#### GW-04 · Gallery wall listing and page
Must · L · **Specs:** 02 §3 · 05 §5.6, §6 (Gallery wall page) · 03 J2 · **Depends on:** GW-02, GW-03, PRC-03
- [ ] `/gallery-walls` filters by room and number of pieces.
- [ ] `/gallery-walls/{slug}` shows the wall at scale, in its scene and on a plain wall, with:
  - a frame and mount choice applied to every piece;
  - each piece's print size and final size;
  - the set price with the wall discount.
- [ ] The page states the minimum wall width (for example "Needs a wall at least 190 cm wide"). When the set ships as several parcels, it says so.

#### GW-05 · Swap a piece
Must · M · **Specs:** 05 §5.6 (`SwapSheet`) · 06 §14 · **Depends on:** GW-04
- [ ] Alternatives share orientation and size, ranked by 0.6 × palette similarity + 0.4 × mood similarity; top 12.
- [ ] A swap keeps the layout and updates the price. The swapped design is what goes to the cart.

#### GW-06 · Add the whole wall to cart
Must · M · **Specs:** 04 §10 · 06 §6 (Cart groups) · **Depends on:** GW-04, CHK-01
- [ ] `POST /api/cart/walls` re-validates the design on the server and creates one wall group with its lines. It is idempotent per request key.
- [ ] `POST /api/cart/walls` takes the design as shown, swaps and set options included, with an `Idempotency-Key`; a retry never adds a second group.
- [ ] Removing or changing a piece in a group re-prices the group, and says so when the discount tier changes.

#### GW-07 · Hanging map
Should · M · **Specs:** 04 §12 · 02 §3 · **Depends on:** GW-02, CHK-11
- [ ] `/hanging-map/{token}` (`noindex`) prints the arrangement with nail positions measured from reference point R, for sawtooth and D-ring hangers.
- [ ] The link is sent in the delivered email and shown on the order page.

### E07 · Cart, checkout and payments

#### CHK-01 · Cart service and API
Must · M · **Specs:** 06 §6 (Cart) · 08 §9 (Guests) · **Depends on:** PRC-03, F-06
- [ ] A guest cart is keyed by a random token in an `HttpOnly` cookie, stored hashed. Lines keep the choices, never prices, and carts expire after 30 days.
- [ ] `/api/cart/*` adds, updates, removes and quotes, with an `Origin` check and rate limits.
- [ ] The merge function exists and is tested: when sign-in ships (ACC-01), it merges carts without duplicating wall groups.
- [ ] Tampering tests: prices sent by the client are rejected (422), and another visitor's cart is refused.

#### CHK-02 · Cart drawer and page
Must · M · **Specs:** 05 §5.7, §6 (Cart drawer and page) · **Depends on:** CHK-01, DS-03
- [ ] The drawer opens on add. Lines show the configuration and final size; quantity appears only on ungrouped lines.
- [ ] `CartWallGroup` shows the group, its discount, and what changes if a piece is removed.
- [ ] A price that changed since it was shown is pointed out before checkout.

#### CHK-03 · Checkout: contact and address
Must · M · **Specs:** 05 §5.8, §6 (Checkout) · 06 §6 (Address) · **Depends on:** CHK-02, DS-02
- [ ] One page with three numbered sections and no site navigation: logo, WhatsApp and language only.
- [ ] Mobile number first and required. Email is optional except for card and wallet payments.
- [ ] Egyptian address: governorate (27), city or area, street, building, floor, apartment, landmark «علامة مميزة».
- [ ] `autocomplete` attributes; an error summary takes focus on submit; nothing is asked twice.

#### CHK-04 · Delivery
Must · S · **Specs:** 05 §4 (`DeliverySection`) · **Depends on:** CHK-03, PRC-07, PDP-03
- [ ] The zone fee follows the governorate, with estimated arrival dates.
- [ ] A note when the order ships in several parcels, and the free-delivery threshold when one exists.

#### CHK-05 · Order summary and placing the order
Must · L · **Specs:** 08 §5 (Place an order) · 06 §7, §9, §12 · D16 · **Depends on:** CHK-04, PRC-05, F-07, Q13
- [ ] `POST /api/checkout/orders` takes an idempotency key and the total the customer saw. If the server's total differs, it answers `409 PRICE_CHANGED` with the new quote, which is shown before payment.
- [ ] One transaction, with no network calls inside it:
  - re-quotes and redeems the promo;
  - inserts the order (number from the sequence), line snapshots, wall groups, the first payment row and an order event;
  - queues the jobs.

  Provider calls happen after commit.
- [ ] The same key sent again returns the same order.
- [ ] The risk rules of 06 §12 apply, including the COD cap (seed EGP 10,000) and the hold on first orders over EGP 8,000.
- [ ] Sets the order's access cookie. Tax presentation follows Q13.

#### CHK-06 · Card and wallet payments (Paymob)
Must · L · **Specs:** 08 §5 (Paymob webhook, Payment return), §6 · 06 §7 (Payment) · **Depends on:** CHK-05, Q6
- [ ] A `PaymentProvider` adapter with a fake. Field names and endpoints are checked against Paymob's current documentation and kept in one file.
- [ ] The webhook:
  - verifies the HMAC on the raw body;
  - deduplicates by event;
  - matches amount, currency and reference;
  - never moves a status backwards.
- [ ] The return page falls back to a server-side status query and polls for up to 60 seconds. A failed payment offers a retry or another method.
- [ ] Attempts expire after 60 minutes. An order still unpaid after 24 hours is cancelled, after a provider check.
- [ ] Contract tests replay recorded payloads: paid, failed, duplicate, out of order, bad signature.
- [ ] The webhook and the return page confirm the same payment at the same moment: one confirmation, one reservation, one email (integration test).

#### CHK-07 · InstaPay with receipt upload
Must · M · **Specs:** 08 §5 (InstaPay receipt) · 05 §5.9 · **Depends on:** CHK-05, CAT-03, Q6
- [ ] The confirmation page shows the InstaPay address, the amount, the order number as the reference, and how long the order is held (24 hours).
- [ ] The receipt goes straight to R2 through a presigned URL (≤ 10 MB, 5-minute expiry). The server then:
  - checks the size and magic bytes;
  - re-encodes images;
  - moves the order to `awaiting_verification`.
- [ ] A reminder at half the hold; without a receipt the order is cancelled when the hold ends.

#### CHK-08 · Cash on delivery
Must · M · **Specs:** 07 §5 (COD) · 06 §12 · **Depends on:** CHK-05, Q6
- [ ] COD is offered only when the zone allows it, the total is within the cap and the phone isn't blocked. Otherwise the method says why it isn't available.
- [ ] A COD order waits as `awaiting_confirmation`. Three failed attempts over 48 hours cancel it automatically.

#### CHK-09 · Confirmation and order timeline
Must · M · **Specs:** 05 §5.10 · 06 §9 · **Depends on:** CHK-05
- [ ] The confirmation page needs the order's access token and gives the next steps for the payment method.
- [ ] `OrderTimeline` shows the statuses of 06 §9 in customer words, in both languages.

#### CHK-10 · Track your order
Must · S · **Specs:** 02 §3 · 08 §9 (Rate limits) · **Depends on:** CHK-09
- [ ] `/track` by order number and mobile number. A wrong pair gets the same answer as an unknown order.
- [ ] Rate limits: 10 per 10 minutes per IP, 5 per 10 minutes per order.

#### CHK-11 · Transactional emails
Must · M · **Specs:** 08 §8 · **Depends on:** F-07, CHK-05
- [ ] The eight emails of 08 §8 in React Email, in the order's language (Arabic as in 08 §8), each with a plain-text part.
- [ ] Sent through the jobs queue and logged on the order timeline; no marketing content.
- [ ] SPF, DKIM and DMARC aligned; inbox placement checked in Gmail and Outlook in both languages.

#### CHK-12 · Gift note
Could · S · **Specs:** 03 J7 · **Depends on:** CHK-05, ADM-05
- [ ] An optional gift message is printed on the packing slip, which then hides prices.

### E08 · Accounts

#### ACC-01 · Sign in with an email link
Should · M · **Specs:** 08 §9 (Customers) · 06 §6 (Customer) · D15, D18 · **Depends on:** CHK-01
- [ ] Better Auth with its magic-link plugin. Links are single use, valid for 15 minutes and stored hashed. The answer is the same whether or not the email exists.
- [ ] Rate limits: 3 per 15 minutes per email, 10 per 15 minutes per IP.
- [ ] The session cookie is `HttpOnly`, `Secure` and `SameSite=Lax`, rotated at sign-in and revoked at sign-out.
- [ ] Orders link to an account only by sign-in at checkout or a verified matching email.

#### ACC-02 · My orders
Should · M · **Specs:** 05 §4 (`OrderList`, `OrderDetail`) · **Depends on:** ACC-01, CHK-09
- [ ] Orders with timeline, items, the hanging map link, and *Report damage* within the claim window.

#### ACC-03 · Address book
Should · S · **Specs:** 06 §6 (Address) · **Depends on:** ACC-01, CHK-03
- [ ] Save and edit addresses and choose a default; checkout offers the saved addresses.

#### ACC-04 · Profile, language and consent
Should · S · **Specs:** 05 §4 (`ProfileForm`) · 08 §10 · **Depends on:** ACC-01
- [ ] Name, preferred language, and marketing consent with its date. Withdrawing consent takes effect at once.

### E09 · Content, SEO and measurement

#### CNT-01 · Home
Must · L · **Specs:** 05 §6 (Home) · 02 §7 · **Depends on:** DSC-02, DSC-04, GW-04, Q12
- [ ] Blocks appear in the order the `homepage` global sets. There is one orchestrated entrance, turned off by reduced motion.
- [ ] The hero room photo is the LCP element and meets the budget. The page is cached and holds no personal data.
- [ ] Real photography from Q12. Stand-ins are labeled in the admin until replaced.

#### CNT-02 · Help hub and topics
Must · M · **Specs:** 02 §3 · 05 §4 (`HelpHub`) · **Depends on:** DS-03, Q8
- [ ] `/help` and `/help/{topic}`: delivery, payment methods, made-to-order times, returns and damage (Q8), hanging and care.
- [ ] Answers first; WhatsApp second, prefilled with the topic.

#### CNT-03 · Journal
Should · M · **Specs:** 02 §3 · 05 §4 (`ArticleCard`, `ArticleBody`) · **Depends on:** CNT-01
- [ ] `/journal` and articles with embedded, shoppable artworks, in Read-mode typography.

#### CNT-04 · Contact and WhatsApp
Must · S · **Specs:** 05 §5.11 · **Depends on:** DS-03
- [ ] `/contact` with WhatsApp, email, and a contact form limited to 5 per hour per IP. `WhatsAppLink` carries the page's context.

#### CNT-05 · Legal pages and consent
Must · M · **Specs:** 08 §10 · 05 §4 (`ConsentBanner`, `LegalPage`) · **Depends on:** DS-03, Q14
- [ ] Terms, privacy and cookies in both languages, approved by counsel, with the processors named.
- [ ] The consent banner offers essential, analytics and marketing choices with equal weight. Nothing optional loads before a choice, and the choice can be changed from the footer.

#### CNT-06 · Newsletter
Must · S · **Specs:** 06 §6 (Subscribers) · **Depends on:** CHK-11
- [ ] Email and an unticked consent box; double opt-in; one-click unsubscribe; rate-limited.

#### CNT-07 · About and Studio hub
Must · S · **Specs:** 02 §3, §7 · **Depends on:** DS-03
- [ ] `/about` (Read mode) and the P1 `/studio` hub, both built from `pages` block layouts. The hub routes to gallery walls, room previews and size help.

#### CNT-08 · SEO plumbing
Must · M · **Specs:** 02 §4, §5 · **Depends on:** F-02
- [ ] Metadata per 02 §5 (titles, descriptions, absolute URLs, social cards), canonical rules, and hreflang with `x-default`.
- [ ] `/sitemap.xml` is an index of per-locale sitemaps, and `robots.txt` follows 02 §5.
- [ ] Changed slugs and uppercase paths answer one permanent redirect (`301` or `308`). Unknown pages answer a real `404` status, never a redirect to home.
- [ ] `Organization` (name, logo, URL, WhatsApp contact, social profiles) and `WebSite` JSON-LD on each locale's home page; `Article` (author, `datePublished`, `dateModified`) on journal posts. Every template passes the Rich Results Test in both locales.

#### CNT-09 · Analytics and the north star
Must · M · **Specs:** 01 › Success measures · 08 §10, §12 · **Depends on:** CNT-05, CHK-05
- [ ] An event dictionary in the repository: names, properties, owner. It covers viewing and configuring a piece, room preview, add to cart (single or wall), checkout steps, and order placed and paid by method.
- [ ] PostHog (EU), GA4 consent mode and the Meta Pixel load only after consent. Server-side purchase events are deduplicated with the pixel.
- [ ] The north star (walls completed per month) and the P1 measures of 01 can be computed from day one.

### E10 · Admin and operations

#### ADM-01 · Staff access, roles and audit
Must · M · **Specs:** 07 §1–3 · 08 §9 (Staff) · **Depends on:** F-04
- [ ] The permission matrix lives in `src/lib/identity/permissions.ts`; navigation and actions are generated from it.
- [ ] A test per permission proves the server refuses a low-privilege user's direct call.
- [ ] Lockout after 5 failed attempts for 10 minutes; 8-hour sessions; re-authentication for sensitive actions.
- [ ] A second factor is required. An ADR chooses between a TOTP plugin and an identity-aware proxy, and it is live before launch.
- [ ] The separation of duties of 07 §2.

#### ADM-02 · Today and staff notifications
Must · M · **Specs:** 07 §4, §16 · **Depends on:** ADM-03
- [ ] *Needs action* counts link to their queues. Today's numbers show yesterday's beside them; alerts and capacity as in 07 §4.
- [ ] Staff notifications by email per role (07 §16).

#### ADM-03 · Orders: queues and support view
Must · L · **Specs:** 07 §5 (Queues and views, Order support view) · 06 §7 · **Depends on:** CHK-05, ADM-01
- [ ] Queues, saved views, and the order support view with every panel of 07 §5.
- [ ] Status fields can't be edited directly. Only the actions the transition map allows are shown, and each writes an order event with actor, reason and request ID.

#### ADM-04 · COD confirmation, transfer verification, cancel and refund
Must · L · **Specs:** 07 §5 · 06 §7 (Refund), §9 · **Depends on:** ADM-03, CHK-06, CHK-07, CHK-08
- [ ] COD confirmation records each attempt and its outcome. Risk holds are cleared with a reason.
- [ ] InstaPay transfers are verified, or rejected with a reason, and the customer is told.
- [ ] Cancel and refund:
  - refunds never exceed the refundable amount, even with two staff acting at once (concurrency test);
  - card refunds go through the provider with an idempotency key;
  - above the threshold, a second person approves.

#### ADM-05 · Production board, job sheets and QC
Must · L · **Specs:** 07 §6 · 06 §8 (Production job) · **Depends on:** ADM-03, PRC-04, Q3
- [ ] Jobs move `queued → printing → framing → qc → packed`, with `awaiting_materials` and `qc_failed` (reprint). The order follows automatically.
- [ ] Job sheets print with geometry and BOM for every size × frame × mount (snapshot tests). The master downloads by signed URL.
- [ ] Daily capacity (`production-settings.dailyCapacity`) drives the promised dates.

#### ADM-06 · Shipping with the courier
Must · L · **Specs:** 07 §7 · 08 §5 (Courier webhook), §7 · **Depends on:** ADM-05, PRC-07, Q7
- [ ] A `ShippingProvider` adapter with a fake and the courier's sandbox. Its status map has contract tests on recorded payloads.
- [ ] Parcels per order, labels (private PDFs), pickups and packing slips, with the COD amount on the shipment.
- [ ] The verified webhook moves orders to `shipped`, `delivered` or `returned`. Failed attempts and returns to origin have their own queue, and refusals update the phone record.

#### ADM-07 · Stock
Must · M · **Specs:** 07 §11 · 06 §8 (Stock) · **Depends on:** PRC-04
- [ ] Receive, adjust (a second person above the threshold), the movements ledger and the BOM viewer. Low-stock alerts fire at the reorder point.
- [ ] A daily reconciliation job checks that the ledger sums match the counters.

#### ADM-08 · Money: settlements, remittances, reconciliation, royalties
Must · L · **Specs:** 07 §8, §14 · 06 §7 (Reconciliation) · **Depends on:** ADM-04, ADM-06, CAT-04, Q9, Q13
- [ ] Imports of provider settlements and courier remittances are idempotent. Matched lines move COD from `collected` to `paid`; unmatched lines appear in reconciliation.
- [ ] Outstanding COD by courier and age.
- [ ] A royalty statement per artist and period from completed orders, per the model in Q9.
- [ ] Tax fields and invoice or receipt numbering per Q13.

#### ADM-09 · Customers and claims
Must · M · **Specs:** 07 §12 · 03 A4 · 06 §8 (Claim) · **Depends on:** ADM-03, Q8
- [ ] The customer view shows orders, contact history and the phone record. Erasure (owner or admin) anonymizes as 08 §10 describes.
- [ ] Damage claims with photos within the window (seed 48 hours), resolved by a reprint, a partial refund or a return, each through the services.

#### ADM-10 · Reports and exports
Must · M · **Specs:** 07 §14 · 01 › Success measures · **Depends on:** ADM-08, CNT-09
- [ ] Sales, walls completed (the north star), operations and royalties reports, from real data only.
- [ ] XLSX and CSV (UTF-8 with BOM) that open correctly in Excel with Arabic text.

#### ADM-11 · Pricing and settings screens
Must · M · **Specs:** 07 §10, §15 · **Depends on:** PRC-02, PRC-05, PRC-07
- [ ] An editable price matrix by size × frame × mount, with a preview of tier prices. Changes are audited and revalidate the `pricing` tag.
- [ ] Wall rules, promo codes and shipping zones, and the site, checkout, production and pricing settings.

### E11 · Quality and launch

#### QA-01 · Test harness and CI gates
Must · M · **Specs:** 08 §14 · **Depends on:** F-01
- [ ] Vitest with fast-check, and integration tests against a PostgreSQL service in CI.
- [ ] Playwright projects for phone and desktop × `ar` and `en`, with axe and screenshots in the Playwright container.
- [ ] Lighthouse CI with the budgets of 08 §11.
- [ ] The default pipeline stays under 10 minutes; flaky tests are quarantined within a day.

#### QA-02 · End-to-end journeys
Must · L · **Specs:** 08 §14 · 03 J1, J2, J8, A3 · **Depends on:** CHK-11, ADM-06
- [ ] The journeys of 08 §14, including the tampering cases, pass on the preview in both languages.

#### QA-03 · Accessibility audit
Must · M · **Specs:** 05 §9 · **Depends on:** QA-02
- [ ] axe on every template in both locales finds no serious or critical issue, and checkout works with the keyboard alone.
- [ ] Manual passes with VoiceOver (iOS Safari) and TalkBack (Android Chrome) over J1 and J2. Findings are fixed, or logged with an owner.

#### QA-04 · Performance and query audit
Must · M · **Specs:** 08 §11 · 06 §17 · **Depends on:** QA-02
- [ ] Budgets hold in production-like conditions; 4× CPU throttling and Slow 4G are checked by hand.
- [ ] The top queries are inspected with `EXPLAIN (ANALYZE, BUFFERS)`, and list pages keep a flat query count as rows grow.

#### QA-05 · Security and privacy review
Must · M · **Specs:** 08 §9, §10 · **Depends on:** QA-02
- [ ] Authorization tests for every resource: cart, order, receipt, design and every admin action.
- [ ] Tampering tests; headers, CSP and rate limits verified.
- [ ] `azm check . --sev P2` over the whole codebase leaves no open P0 or P1. An external review if the budget allows.

#### QA-06 · Bilingual copy and RTL review
Must · M · **Specs:** 05 §3, §8 · **Depends on:** Q2
- [ ] The copywriter reviews every Arabic string and email in context; no machine translation ships.
- [ ] Screenshots of every template in both directions: physical renders identical, digits consistent.

#### QA-07 · Launch catalog
Must · M · **Specs:** 07 §9 (Bulk import) · **Depends on:** CAT-05, CAT-06, GW-03, Q10
- [ ] The launch catalog of Q10 is imported, reviewed in both languages and published, with real photography, gallery walls and at least three calibrated scenes.

#### QA-08 · Launch readiness
Must · M · **Specs:** §9 of this document · **Depends on:** every Must story
- [ ] Every item of the launch checklist (§9) is ticked, and the owner signs off.

## 6. Sprint plan (P1)

Two-week sprints, indicative. The plan assumes two full-stack developers working with Claude Code, a designer for the Direction phase and reviews, and the owner for content and operations. Re-plan after S1 with the measured velocity. When a sprint runs over, Should and Could stories move first; a Must never ships half done.

| Sprint | Goal | Stories | Settle before it starts |
|---|---|---|---|
| S0 | Ground ready, direction chosen | F-01 – F-07, QA-01, ADM-01, PRC-01 | Q1, Q2, Q11 |
| S1 | Design system, catalog in the admin, pricing engine | DS-01 – DS-05, CAT-01, CAT-02, CAT-03, PRC-02, PRC-07, PRC-03, GW-01 | Seeds stand in for Q4, Q5, Q7 |
| S2 | Browse and configure | CHK-01, DSC-01, DSC-02, DSC-03, PDP-01, PDP-02, PRC-04, PDP-03, PDP-05, CAT-04, CNT-08 | Q3, Q9 |
| S3 | See it in a room, find it, cart | CAT-05, CAT-06, PDP-04, PDP-07, DSC-04, DSC-05, DSC-06, CHK-02, GW-02, CNT-04, CNT-07 | Q10, Q12 |
| S4 | Gallery walls and checkout | GW-03, GW-04, GW-05, GW-06, PDP-06, PRC-05, PRC-06, CHK-03, CHK-04, CHK-05 | Q13 |
| S5 | Payments and order operations | CHK-06, CHK-07, CHK-08, CHK-09, CHK-10, CHK-11, ADM-03, ADM-04, ADM-02, CNT-05, CNT-06 | Q6, Q14 |
| S6 | Fulfillment, money and the home page | ADM-05 – ADM-11, CNT-01, CNT-02, CNT-09 | Q8, final Q7 |
| S7 | Hardening and launch | QA-02 – QA-08; Should: ACC-01 – ACC-04, DSC-07, GW-07, CNT-03; Could: CHK-12 | Final Q4, Q5 (seeds replaced) |

**Milestones**
- **End of S4:** internal demo of J1 and J2 end to end, with cash on delivery and the fake courier.
- **End of S6:** feature complete for Must stories; catalog loading (from S3) is nearly done.
- **S7:** soft launch with real orders, then public launch on the owner's sign-off.

## 7. P2 backlog

### E12 · Wall Studio (P2, behind the `studio` flag)

The Studio's acceptance checklist is 04 §22; each story owns part of it.

| ID | Story | Specs | Depends on |
|---|---|---|---|
| ST-01 | Studio shell: `/studio/wall` routes, the feature flag, lazy loading within the 300 KB budget, desktop and phone layouts | 04 §4, §19 | GW-02 |
| ST-02 | Studio state: the store, 100-step undo and redo, autosave to local storage, `schemaVersion` migrations | 04 §7 (History), §18 | ST-01 |
| ST-03 | Wall setup: presets, custom sizes within limits, wall color, eye level, furniture | 04 §5 (Step 1) | ST-02 |
| ST-04 | Templates: picker, apply, re-flow when sizes or spacing change | 04 §5 (Step 2), §6 | ST-03, GW-01 |
| ST-05 | Art tray: Recommended (rule-based), Search, Saved, Collections | 04 §5 (Step 3) | ST-02, DSC-06 |
| ST-06 | Add, replace and remove pieces | 04 §5 (Step 3) | ST-04, ST-05 |
| ST-07 | Canvas: render, select, zoom and pan | 04 §4, §7 | ST-02 |
| ST-08 | Drag on the 10 mm grid with smart guides; a manual drag switches to free mode (undoable) | 04 §7 (Dragging) | ST-07 |
| ST-09 | Keyboard map and nudge pad | 04 §7 (Keyboard), §16 | ST-08 |
| ST-10 | Touch: drag, pinch zoom, the piece sheet on phones | 04 §7 (Touch) | ST-08 |
| ST-11 | Inspector and piece sheet: size, frame and mount per piece; apply to all; final size and price for the selection | 04 §4 | ST-06 |
| ST-12 | Validation summary: every rule of 04 §8, with its fix; a blocked add-to-cart explains why | 04 §8 | ST-06, GW-01 |
| ST-13 | Price dock: a live quote from the pricing module that equals the server quote at add-to-cart | 04 §9 | ST-11, PRC-03 |
| ST-14 | Add the whole wall to cart; editing a group from the cart opens it in the Studio and round-trips | 04 §10 | ST-13, GW-06 |
| ST-15 | Save as a guest (180-day token) or to an account; *My walls*; the hanging map for saved designs | 04 §11, §12 | ST-02, ACC-01 |
| ST-16 | Share: `/w/{shortId}` (8 characters) with a preview image; *Customize this wall* duplicates it | 04 §11 | ST-15 |
| ST-17 | List view: full control without dragging, with screen-reader announcements | 04 §16 | ST-11 |
| ST-18 | Analytics events; performance (60 fps drag with 20 pieces on a mid-range Android phone); the launch checklist of 04 §22 | 04 §19, §20, §22 | ST-01 – ST-17 |
| ST-19 | P2.1 · My wall photo: upload, calibration by an A4 sheet or a known length, 30-day retention unless saved | 04 §13 | ST-18 |
| ST-20 | P2.1 · Curator mode and the furniture library | 04 §14 | ST-18, GW-03 |

### E13 · Find your reflection and AI (P2)

Load the `claude-api` skill before any of these. AI-01 also builds the shared parts:
- the `AiClient` port and its fake;
- the eval harness;
- cost tracking with a monthly budget alert;
- the consent copy.

| ID | Story | Specs | Depends on |
|---|---|---|---|
| AI-01 | Room analysis of a consented photo, with its eval set and a fallback to the quiz questions | 08 §15 | CNT-05 |
| AI-02 | The quiz (`/find-your-reflection`): five questions to a profile, with a rule-based fallback | 08 §15 · 03 J4 | AI-01 |
| AI-03 | Results: three buyable walls with reasons in both languages | 08 §15 · 02 §3 | AI-02, GW-06 |
| AI-04 | The Studio's Recommended tray, ranked with reasons | 08 §15 · 04 §15 | AI-02, ST-05 |
| AI-05 | Catalog assistant: draft tags, alt text and story for staff review | 08 §15 | CAT-02 |
| AI-06 | Back-catalog tagging through the batch API | 08 §15 | AI-05 |

### E14 · Frame your photo (P2)

| ID | Story | Specs | Depends on |
|---|---|---|---|
| CU-01 | Upload straight to the private bucket, with a resolution check per size and a rights confirmation | 03 J6 · 08 §9 (Uploads) | CAT-03 |
| CU-02 | Crop to the ISO ratio and preview with `FramedArtwork` | 03 J6 · 05 §5.1 | CU-01, DS-04 |
| CU-03 | Pricing, cart line and production master for a custom photo | 06 §19 | CU-02, PRC-03, ADM-05 |
| CU-04 | Moderation queue and retention; prohibited content is refused before production | 03 J6 · 08 §10 | CU-01 |

### E15 · Engagement (P2)

| ID | Story | Specs | Depends on |
|---|---|---|---|
| ENG-01 | WhatsApp updates with opt-in: order placed, confirm your COD order (quick replies confirm it), shipped, delivered with the hanging map | 08 §8 | CHK-11, ADM-04 |
| ENG-02 | Verified reviews with photos, only from delivered orders and moderated; rating markup only then | 01 (no invented reviews) · 02 §5 | ACC-02 |
| ENG-03 | Abandoned-cart reminder: one email, only with marketing consent | 08 §10 | CNT-09, CHK-11 |
| ENG-04 | Post-delivery care: hanging help, and an invitation to share the finished wall, collected with consent for P3 Real homes | 03 J8 | CHK-11 |

## 8. P3 epics (outline)

Refined into stories when P2 ships.

| Epic | Scope | Builds on |
|---|---|---|
| WebAR | A piece or a whole wall placed in AR on supported phones | GW-02, ST-18 |
| Custom artwork studio | Coordinates, typography, portraits, memory sets (`/custom/{type}`) | CU-01 – CU-04 |
| Limited drops and identity cards | Numbered editions; QR identity cards at `/id/{code}` | CAT-04, ADM-05 |
| Interior designers club | Trade accounts, project boards, quotes (J9) | ACC-01, ST-15 |
| Gifting | Gift guide and gift cards | CHK-12 |
| Real homes | Customer walls, shoppable, published with consent | ENG-04 |
| Artist submissions | `/submit-art` and a review workflow | CAT-04 |
| Lighting match and stylist consultations | 04 §1 (P3) | ST-19 |

## 9. Launch checklist (QA-08)

**Product and data**
- [ ] Every seed value is replaced by the owner's answers: materials and profiles (Q4), prices (Q5), payment policy (Q6), zones and fees (Q7).
- [ ] The launch catalog is published (QA-07); development scenes and stand-in photos are gone.
- [ ] Legal pages and the returns and damage policy are approved (Q8, Q14); tax handling is confirmed (Q13).

**Payments and delivery**
- [ ] Live Paymob keys in production only. A real low-value card payment and its refund succeed end to end, and so does a wallet payment.
- [ ] The InstaPay address is verified with a real transfer; the COD policy is set.
- [ ] The courier's live account works: a test shipment to each zone, and packaging for L parcels tested.

**Operations**
- [ ] Staff accounts have a second factor and the right roles; separation of duties is tested.
- [ ] Staff are trained on COD confirmation, transfer verification, production and claims (07).
- [ ] The WhatsApp Business number and the help topics are live.

**Reliability**
- [ ] Every alert in 08 §12 is test-fired and received by its owner; uptime checks and cron monitors are green.
- [ ] A restore drill from backup is done, with the recovery time recorded.
- [ ] Rollback is rehearsed (promote the previous deployment).

**Quality**
- [ ] QA-02 to QA-06 are closed with no open P0 or P1.
- [ ] Performance budgets and Core Web Vitals checks pass on production.

**Search, email and measurement**
- [ ] Search Console is verified and the sitemaps submitted for both locales; robots and redirects are checked.
- [ ] SPF, DKIM and DMARC pass, and every email template is checked in both languages in Gmail and Outlook.
- [ ] Consent works as designed (nothing optional loads before a choice), and the north star can be computed.

**Go-live**
- [ ] Soft launch: real orders by the team and friends, across every payment method and at least three zones, delivered and reconciled.
- [ ] The owner signs off.

## 10. Risks

| Risk | Early signal | Response | Owner |
|---|---|---|---|
| Production capacity or material lead times slip | Jobs waiting for materials; late dispatches | Capacity-based promises (PDP-03, ADM-05); reorder points; a partner lab as backup (Q3) | Operations |
| COD refusals and returns to origin | Return-to-origin rate; refusals per phone | Confirmation queue, phone records, COD cap, no COD in remote zones; weekly review | Operations |
| Breakage in transit | Damage claims per order | Acrylic glazing (D09), packaging per parcel class, the claims flow, courier liability terms | Operations |
| Arabic reads like a translation | Copywriter findings; support questions | Copywriter involved from S1 (QA-06); no machine translation ships | Owner |
| Image rights disputes | Missing contracts; licenses near their end | Rights required to publish (CAT-04); 30-day alerts | Curator |
| Payment or courier integration details change | Contract tests fail; provider notices | Adapters with contract tests; sandbox work starts in S5 with CHK-06 | Developer |
| Studio scope creeps into P1 | P2 tasks in P1 sprints | P1 builds only the engine and renderer (GW-01, GW-02); the Studio stays behind its flag | Owner |
| Slow pages on mid-range Android phones | Lighthouse CI; field Web Vitals | Budgets enforced from S1; images through renditions | Developer |
| Data-protection obligations (PDPL) | Counsel's answer to Q14 | Ask early; consent, minimization and retention are already designed (08 §10) | Owner |
| Hosting costs grow with traffic | Monthly bills | Renditions instead of on-demand image optimization; caching (08 §4); monthly review | Owner |

## 11. Open questions and the stories they block

Every question in README › Open questions maps to stories in this backlog.

| Question | Blocks | Needed by |
|---|---|---|
| Q1 · Stack | F-01, F-03 | S0 |
| Q2 · Default language, Arabic register | F-02, QA-06, all copy | S0 |
| Q3 · Production model | PDP-03, ADM-05 | S2 |
| Q4 · Sizes and materials | PRC-01, DS-04 | Seeds until S7 |
| Q5 · Price matrix | PRC-02 | Seeds until S7 |
| Q6 · Paymob, InstaPay, COD policy | CHK-06, CHK-07, CHK-08 | S5 |
| Q7 · Courier, zones, rates | PRC-07, ADM-06 | Seeds until S6 |
| Q8 · Returns and damage policy | CNT-02, ADM-09 | S6 |
| Q9 · Rights and royalties | CAT-04, ADM-08 | S2 |
| Q10 · Launch catalog | QA-07 | S3, when loading starts |
| Q11 · Brand identity | F-05 | S0 |
| Q12 · Photography and room scenes | CNT-01, PDP-04, CAT-06 | S3 |
| Q13 · Tax and e-invoicing | CHK-05, ADM-08 | S4 |
| Q14 · Data protection (PDPL) | CNT-05, QA-08 | S5 |

## 12. Adding a story

```markdown
#### XXX-NN · Title in sentence case
Must | Should | Could · S | M | L · **Specs:** doc §section · **Depends on:** story IDs, questions
- [ ] An observable outcome that can be tested on the preview
```

New stories take the next number in their epic. A story that grows past L is split before it starts.
