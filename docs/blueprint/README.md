# ART Reflection — Product Blueprint

> **Your walls are a reflection of you.**
> فن يعكس شخصيتك، ومساحة تحكي حكايتك.

| | |
|---|---|
| Version | 1.0 — 2026-12-04 |
| Status | Draft for owner review. Decisions marked *Proposed* need a yes before Sprint 0 ends. |
| Source | The ART Reflection vision document (Arabic), turned into buildable specs |

This folder is the source of truth for building ART Reflection: a bilingual (Arabic / English) online art gallery, interior styling studio and custom wall-art store for Egypt. Customers discover art that fits them, compose a whole wall, see it at real scale before buying, and receive it framed and ready to hang.

## Documents

| # | Document | Answers | Read it when |
|---|---|---|---|
| 01 | [Vision & principles](01-vision-and-principles.md) | Why we exist, how we win, the rules every decision follows, design intake | Before anything else |
| 02 | [Sitemap](02-sitemap.md) | Every page, its route, phase and job; navigation; URL and SEO rules | Pages, routing, SEO |
| 03 | [User journeys](03-user-journeys.md) | Who buys, how they move, where they get stuck; internal operations journeys | Any customer or staff flow |
| 04 | [Wall Studio](04-wall-studio.md) | The signature feature: layout engine, editor, pricing, sharing, hanging map, wall photos | Gallery walls (P1) and the Studio (P2) |
| 05 | [UI components](05-ui-components.md) | Token roles, component inventory and specs, page compositions, copy, accessibility | Any UI work |
| 06 | [Data model](06-data-model.md) | Entities, fields, enums, pricing and dimension math, JSON schemas, seeds | Any backend or CMS work |
| 07 | [Admin dashboard](07-admin-dashboard.md) | Roles, order and production workflows, catalog, pricing and stock tools, reports | Admin and operations |
| 08 | [Tech architecture](08-tech-architecture.md) | Stack, integrations, payments, AI services, security, performance, testing | Setup and integrations |
| 09 | [MVP backlog](09-mvp-backlog.md) | Epics, stories with acceptance criteria, sprint plan, launch checklist | Planning and every build session |

The root [`CLAUDE.md`](../../CLAUDE.md) holds the rules Claude Code follows in every session.

## How to build from this with Claude Code

1. Pick the next story in [09-mvp-backlog.md](09-mvp-backlog.md) whose dependencies are done.
2. Start the session with: *"Implement story CAT-04. Read CLAUDE.md and every spec the story lists first."*
3. One story per branch and pull request. The story's acceptance criteria are its test plan.
4. When the code has to differ from the blueprint, change the blueprint in the same pull request and record it in the decision log below.
5. UI stories follow the studio's UI/UX system (`aboalazm-uiux-os`): visual values come from `DESIGN.md` once the Direction phase (story F-05) is approved.

## Phases at a glance

| Phase | Name | Goal | Headline features |
|---|---|---|---|
| **P1** | Premium e-commerce (MVP) | Sell framed art and curated walls beautifully, in Arabic and English, with Egyptian payment methods | Gallery-grade home; discovery by feeling, room, style, color and size; configurable product pages; view in a room (calibrated scenes); curated gallery walls bought in one click; cart and checkout (card, wallet, cash on delivery, InstaPay); admin for catalog, pricing, stock, orders and production |
| **P2** | Interactive art experience | Let customers compose and personalize | Wall Studio; use your own wall photo; save and share walls; Find Your Reflection (AI stylist); frame your own photo; WhatsApp updates |
| **P3** | ART Reflection ecosystem | Deepen the brand and open new revenue | WebAR; custom artwork studio; artist collaborations and limited drops with identity cards; interior designers club; gifting; real homes gallery |

## Decision log

| ID | Decision | Why | Status |
|---|---|---|---|
| D01 | Compete on curation and experience, not catalog size. Launch with a curated catalog (indicatively 150–300 artworks). | The vision's market read: many designs, frame colors and photo customization are already offered locally; they don't differentiate. | Accepted (vision) |
| D02 | A curated gallery wall and a customer's Studio design are the same object: a `WallDesign`. | P1 gallery walls build the layout engine and renderer that the P2 Studio reuses; one cart path for both. | Proposed |
| D03 | Configurations (size × frame × mount) are computed from a price matrix, not stored as per-artwork variants. | Avoids ~40 variants per artwork; one place to change prices; one function serves product pages, walls, cart and checkout. | Proposed |
| D04 | Units: integer millimetres. Money: integer minor units (EGP piasters). Percentages: basis points. | No float rounding errors; production already works in millimetres. | Proposed |
| D05 | Stack: Next.js + Payload CMS 3 + PostgreSQL in TypeScript, hosted on Vercel + Neon + Cloudflare R2. | One codebase gives storefront, API and a generated, localized admin; full control of pricing, walls, Studio and Egyptian checkout. See [08 › Stack](08-tech-architecture.md). Confirmed by implementation, not just proposal: F-01 and F-02 have both shipped on exactly this stack, with a real Neon-backed Vercel deployment live since F-01. See [ADR 0001](../adr/0001-stack.md). | **Accepted (confirmed by implementation)** |
| D06 | `ar` and `en` are both first-class. Every page lives under `/ar` or `/en`; slugs are shared ASCII; `/` negotiates by cookie, then browser language, then `en`. | Arabic is never an afterthought; ASCII links survive WhatsApp sharing. | **Proposed — confirm default** |
| D07 | Western digits (0–9) in both languages for prices, sizes, dates and order numbers. | One numeral system across product, packing slips and courier labels. | **Proposed — confirm** |
| D08 | Print sizes A4 / A3 / A2 (ISO 216). A mounted print uses the next ISO frame size up (A4→A3, A3→A2, A2→A1). | Standard frames and boards; mount borders stay proportional; simpler stock. | **Proposed — confirm with production** |
| D09 | Shatter-resistant acrylic glazing is standard. | Courier delivery to every governorate; glass breakage drives damage claims. | Proposed |
| D10 | Payments: Paymob (cards and mobile wallets; instalments if enabled on the account), cash on delivery, InstaPay with receipt verification. | Matches how people in Egypt pay online; parity with local competitors. | Proposed |
| D11 | Shipping through a courier API with COD collection (Bosta proposed) behind a `ShippingProvider` interface. | Labels, tracking and COD reconciliation without manual work; the provider stays swappable. | Proposed |
| D12 | "See it on your wall" ladder: calibrated 2D room scenes (P1) → the customer's wall photo (P2) → WebAR (P3). | The vision's own recommendation: real-scale 2D first, AR once it earns its cost. | Accepted (vision) |
| D13 | AI recommends only published, available catalog items. The model ranks and explains; it never invents products or images. | Vision requirement; every suggestion is buyable. | Accepted (vision) |
| D14 | Physical-scale renders (Studio canvas, room previews, wall renders) never mirror in RTL. Only the interface around them mirrors. | A wall is physical; a layout must look identical in both languages. | Proposed |
| D15 | Guest checkout is the default; accounts are optional (email magic link). | Fewer steps; most cash-on-delivery buyers won't create accounts. | Proposed |
| D16 | Prices are computed only by the server's pricing module. The client may display prices from the same module, but checkout recomputes and shows any change before payment. | Prevents tampering and stale prices. | Proposed |
| D17 | No square or custom sizes in P1. Catalog art is prepared at the ISO ratio (1 : 1.414), portrait or landscape. | Keeps production, stock and rendering simple at launch. | Proposed |
| D18 | Customers sign in with Better Auth (email magic link, database sessions). Staff sign in to the admin with Payload auth: lockout, 8-hour sessions and a required second factor. | A maintained library instead of hand-rolled customer tokens; Payload's own auth for the admin it generates. See [08 › Auth](08-tech-architecture.md). | Proposed |
| D19 | Side effects (emails, courier calls, analytics, WhatsApp) run through Payload's jobs queue as a transactional outbox: enqueued in the same transaction as the change, run by `after()` (real-time, on the request that enqueued the job) and by Vercel Cron as a catch-up safety net. | Nothing is lost or sent twice when a request fails halfway; no extra infrastructure. Confirmed by implementation, not just proposal: F-07 ships the real queue/runner/retry/cron-auth/monitor/timezone machinery, proven by a real Postgres integration test — with no business task yet, since none of cart/checkout/orders exist (CHK/ORD/PRC-\* each register their own task when they land). The cron runs daily, not every minute as 08 §5 specs — this project's real Vercel account is Hobby, which rejects a cron more frequent than daily; `after()` stays the real-time path either way. Moving to Pro restores the every-minute cadence (change `vercel.json` only). See [ADR 0003](../adr/0003-jobs-as-outbox.md). | **Accepted (confirmed by implementation; cron cadence reduced to daily on the Hobby plan)** |
| D20 | Order, payment, production and shipment statuses are separate fields, each with its own transition map. Every change writes an append-only order event. | A cash-on-delivery order can be delivered and still unpaid; one status field can't say that. The events are the audit trail. See [06 › Lifecycles](06-data-model.md). | Proposed |
| D21 | Files upload from the browser straight to R2 through presigned URLs. Private files (print masters, receipts, claim photos, labels) are served only by short-lived signed URLs. | Vercel functions accept at most 4.5 MB request bodies; receipts and masters never sit on public URLs. | Proposed |
| D22 | Visual direction confirmed from an already-built prototype (`.design/prototype/`) rather than a fresh F-05 intake: warm cream ground, terracotta accent, Fraunces + IBM Plex Sans/Arabic. See `DESIGN.md` and `.design/brief.md`. | The owner asked to see the Home page built from the existing prototype now, ahead of formal F-05. This directly conflicted with `01`'s "Notes for the Direction phase" (near-white ground, Egyptian-blue accent, explicitly against "cream + serif + terracotta") — raised to the owner explicitly rather than silently overridden, who confirmed the prototype's direction stands. `01` is updated to match in this same pull request. | **Accepted (owner, confirmed)** |
| D23 | Observability and security baseline (F-06) ships as library code plus the two health endpoints now; the rate-limit wrapper, Origin check and nonce-CSP helper stay unwired until the first route that needs them (cart, checkout, magic-link, account, track, Studio). See [ADR 0010](../adr/0010-observability-and-security-baseline.md). | None of those routes exist yet; wiring infrastructure to a placeholder route would be guessing at a shape instead of discovering it from a real handler. | **Accepted** |
| D24 | DS-01 keeps tokens inline in `src/styles/globals.css`'s `@theme` block rather than adding a separate generated `src/styles/tokens.css`, guarding DESIGN.md/CSS drift with an automated test instead of code generation; the new hex-color lint rule covers `.tsx` render code only, not every arbitrary Tailwind value 05 §1 rule 1 also asks for. See `DESIGN.md` › "DS-01 deviations". | The token file already existed in working, owner-approved form from the Home-page port; moving it was pure structural risk for no behavior change. The broader arbitrary-value lint would fail the build on the Home page's own already-shipped, approved values — out of scope for this story to fix. | **Accepted** |
| D25 | The storefront's design and motion language: a "museum wall label" direction. Framed works are drawn physically (container-query units, true relative scale on wall-tone tiles), hairlines instead of cards, one accent per view, and a single motion vocabulary (`motion-hang`, `-rise`, `-reveal`, `-drift`, `-tick`, `-sheet`) that respects `prefers-reduced-motion`. See `DESIGN.md` › Motion. | The brief asked for a gallery, not a template, and for the previous site's movement to come back as one system with the artwork as the hero. | **Accepted** |
| D26 | The store runs in `preview` mode until the owner's launch catalog, prices and delivery rules exist (Q4-Q10). In `preview`, delivery is never priced, an order is a *request* (`pending:awaiting_confirmation`, `paymentMethod: "unset"`, `paymentStatus: "unpaid"`), and the interface says so on every page that shows a price. The confirmation page separates "request received", "order confirmed" and "paid". No payment UI exists until a provider is configured (D10). | Nothing may claim an order is confirmed or paid unless a person or a payment provider confirmed it; no shipping rate or payment method is invented. | **Accepted** |
| D27 | Local development and the end-to-end suite can run on `DATA_BACKEND=memory` (the seed modules, in-process carts and orders). The setting is refused when `VERCEL_ENV=production`. The Payload adapters are verified by integration tests against a disposable Postgres in CI. | No local Postgres exists on the owner's machine; the memory backend keeps every journey testable without touching a real database. | **Accepted** |
| D28 | Cart lines are stored as `carts.lines` and order lines as `orders.lines` (JSON, snapshot of the priced configuration), with optimistic concurrency on the cart (`version`). The 06 tables `cart_lines` and `order_lines` are folded in. | One atomic compare-and-set per cart change and one immutable snapshot per order; no joins to reconstruct what the customer was quoted. | **Accepted** |
| D29 | The Wall Studio's first version is pulled forward from P2 into this release (layout engine in `src/lib/walls`, canvas and panels in `src/components/walls`), and "add this wall to the cart" creates one wall group priced by the bundle rules. | The brief required the Studio to be a working tool, not a promise on the home page. | **Accepted** |
| D30 | Custom (non-ISO) print sizes are a planned feature, which supersedes D17's "no square or custom sizes" once its rules exist. Until then the catalog stays at the ISO ratio and square sample images are cropped to it. Open: how custom sizes are priced, their limits, and whether each work has a print master large enough (Q4, Q5). | The owner confirmed on 2026-12-06 that custom sizes will be offered. The data model does not yet carry them, so nothing is built ahead of the pricing rules. | **Planned (owner, rules pending)** |
| D31 | The owner supplied the logo (circle over triangle mark, "Art Reflection" wordmark, tagline "especially for you"). The header and footer show the mark beside the wordmark as single-colour vector paths in `src/components/brand/Logo.tsx`; the favicon is the mark; app icons and the share image use the gradient tile. The Arabic interface shows the owner's Arabic wordmark (Asset 10) and shares its own gradient card (Asset 11). The artwork taglines ("especially for you", "خصيصا من أجلك") are not drawn in the interface; the localized tagline stays text. Open: the colour use of the gradient beyond icons (the interface keeps one accent). | Closes Q11 for the logo. The earlier text wordmark was a stand-in (DESIGN.md). | **Decided (owner, 2026-12-07)** |

## Open questions

Owners answer these before the stories they block start.

| # | Question | Blocks |
|---|---|---|
| Q1 | Confirm the stack (D05), or name a preferred platform. — **Answered**: D05 stands, confirmed by F-01/F-02 shipping on it; see [ADR 0001](../adr/0001-stack.md). | Sprint 0: F-01, F-03 |
| Q2 | First-visit default language, and the Arabic register for interface copy (simple Modern Standard Arabic or Egyptian colloquial). | F-02, QA-06, all copy |
| Q3 | Production model: in-house printing and framing, a partner lab, or mixed? Daily capacity? | PDP-03, ADM-05 |
| Q4 | Final sizes, frame profiles (face width, depth, material, color), mount colors, glazing, suppliers and their lead times. | PRC-01, DS-04 |
| Q5 | The real price matrix and pricing tiers (cost-based). The seeds in [06](06-data-model.md) are placeholders. | PRC-02 |
| Q6 | Paymob merchant account (which methods are enabled), InstaPay address, cash-on-delivery policy (maximum order value, fee, excluded governorates). | CHK-06, CHK-07, CHK-08 |
| Q7 | Courier, zones, rates and delivery promises per governorate; packaging for large frames. | PRC-07, ADM-06 |
| Q8 | Returns, exchange and damage policy for made-to-order items — confirm with legal counsel. | CNT-02, ADM-09 |
| Q9 | Artwork sourcing and rights: in-house, licensed artists, public domain? Royalty model and payout cycle? | CAT-04, ADM-08 |
| Q10 | Launch catalog: number of artworks, artists, collections and gallery walls; who writes and reviews Arabic and English copy. | QA-07 |
| Q11 | Brand identity: do a logo, colors and type exist, or do we create them first? | F-05 |
| Q12 | Photography: lifestyle shoots for home and collections; at least three room scenes photographed for calibrated previews. | CNT-01, PDP-04, CAT-06 |
| Q13 | Tax: are prices VAT-inclusive, and which e-invoice / e-receipt obligations apply? Confirm with the accountant. | CHK-05, ADM-08 |
| Q14 | Data protection: what do Egypt's Personal Data Protection Law (No. 151 of 2020) and its executive regulations require of us? Licensing or registration, transfers to processors hosted outside Egypt, consent wording, retention periods. Confirm with counsel. | CNT-05, QA-08 |

## Glossary

| Term | Arabic | Meaning |
|---|---|---|
| Artwork | عمل فني | A piece of art we sell. One artwork can be configured many ways. |
| Print size | مقاس الطباعة | A4, A3 or A2 — the size of the printed artwork. |
| Frame profile | نوع الإطار | The moulding: BLACK, WHITE, OAK, WALNUT. "No frame" means an unframed print. |
| Mount (passepartout) | باسبارتو | The card border between print and frame: WHITE or CREAM. Requires a frame. |
| Glazing | الواجهة الشفافة | The clear acrylic sheet in front of the print. |
| Configuration | الاختيارات | Artwork + print size + frame + mount. |
| Final framed size | المقاس النهائي بالإطار | What the customer hangs: frame opening plus the frame face on each side. Always shown next to the print size. |
| Wall design | تصميم الحائط | A wall (size, color, optional furniture or photo) plus positioned pieces. |
| Gallery wall | حائط فني جاهز | A curated, published wall design sold as a set. |
| Layout template | قالب التوزيع | A named arrangement rule (Trio, Grid, Salon…) that positions pieces. |
| Room scene | مشهد الغرفة | A photographed room calibrated so art renders at true scale. |
| Wall group | مجموعة الحائط | Cart lines added together from one wall design; they earn the wall discount. |
| Wall discount | خصم الحائط | Tiered discount for buying several framed pieces as one wall. |
| Collection | مجموعة فنية | An editorial set of artworks with a point of view (e.g. The Cairo Collection). |
| Mood | الإحساس | One of five feelings — calm, creative, warm, elegant, bold — used in discovery, filters and the quiz. |
| Hanging map | خريطة التعليق | A printable plan with nail positions for a wall. |
| Production job | أمر تشغيل | The work to print, frame, check and pack one order line. |
| Parcel class | فئة الشحنة | S, M or L — shipping size from the largest outer dimension. |
