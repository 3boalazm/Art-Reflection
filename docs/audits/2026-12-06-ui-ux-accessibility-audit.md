# ART Reflection — Combined UI/UX + Accessibility Audit

**Audit date:** 2026-12-06 (UTC)  
**Product:** bilingual Arabic RTL / English LTR framed wall-art storefront for Egyptian homes  
**Live target:** <https://art-reflection.vercel.app>  
**Repository:** <https://github.com/3boalazm/Art-Reflection>  
**Repository revision inspected:** `a4727105e47f85aa276430698d1576a06381a861` (`main`, PR #14 merge; also the audit branch base)  
**Production status update:** Vercel inspector details supplied in the latest user message report Production `READY`, SHA `a4727105`, dated 2026-12-05, region `iad1`, with migration and Next build completed. This matches the inspected repository revision.

## Executive summary

The public URL currently returns a bilingual, image-led **homepage/brand concept** with editorial collection content, Wall Studio messaging and placeholder labels/prices—not an observable end-to-end purchase. In the inspected repository revision, the cart is disabled; shop cards and room/mood tiles are non-interactive; and the Wall Studio is explanatory copy rather than a usable canvas. The source route tree has no product detail, search/filter, cart, checkout or contact journey. The latest Vercel inspector details supplied in this turn report Production `READY` at `a472710…`, matching the GitHub revision inspected; the source findings therefore apply to the reported current Production release. I could not independently retrieve that deployment record through the connected Vercel integration in this session, so the deployment state/SHA attribution is explicitly based on the supplied inspector evidence.

The source has a coherent starter design system and several good accessibility foundations: separate Latin and Arabic font families, document `lang`/`dir`, semantic page landmarks and heading levels, a skip link, explicit focus styles on primary CTAs, a mobile menu disclosure state, reduced-motion CSS, and strong token-level color contrast. These are foundations, not a WCAG 2.2 AA pass: there is no complete interactive flow to test, and keyboard/screen-reader/browser/viewport testing could not be performed in this environment.

**Overall assessment:** strong visual direction and localization groundwork; **not launch-ready as a store**. If it is intentionally a concept/teaser, that status needs to be explicit and the purchase-oriented promises and inert controls should be adjusted. If it is meant to sell, core commerce and trust work is a release blocker.

## Remediation progress — current worktree

Implementation has started on the active Arena branch. These source fixes are in the current worktree and are **not deployed to Production**:

- Reframed the homepage, metadata, collection, Studio and footer in English and Arabic as a concept preview; explicitly disclose that sample art is not for sale and that catalog/Studio/checkout are in development.
- Removed fake sample prices and release flags from the presentation data/UI; 22 cards now use `article`/headings and are not given purchase-like hover effects. Mood/room imagery is labeled inspiration-only and no longer animates like an actionable filter.
- Removed the disabled cart and inert Contact affordance rather than advertising controls that do nothing.
- Made mobile navigation close on destination selection and Escape, return focus predictably, and added explicit focus treatments. Added responsive anchor offsets for sticky navigation.
- Added an operable marquee Pause/Resume button; reduced-motion mode now stops the marquee and leaves entrance content visible instead of forcing all animations to `0.01ms`.
- Corrected the Arabic navigation landmark label, switched small Dev Kit captions from low-contrast `ink-3` to `ink-2`, and documented/tested actual contrast values including accent on dark for large text.
- Added Playwright/Axe accessibility coverage for both locales, plus mobile-menu, reduced-motion, marquee-control and “preview, not for sale” regressions.

**Remaining launch blockers:** there is still no genuine catalog/data model, product detail/configuration, inventory/availability, pricing service, cart API, checkout/payment/order flow, functional Wall Studio, or verified delivery/returns/support information. I have not fabricated these or built a fake checkout from sample artwork. Completing that P0 commerce scope requires real product/content data and the business decisions/integrations identified in the acceptance criteria below. The Production deployment remains the user-reported `a4727105`; these branch edits are not live.

### Snapshot of assessment

| Area | Assessment | Basis |
|---|---|---|
| Brand/homepage proposition | Clear message and focused hero; visual finish is not fully rated | Live English and Arabic rendered-page text; homepage components in source |
| Navigation / IA | A single long landing page with hash links | Live page content and `SiteHeader.tsx`; only one public locale page route in source |
| Discovery / search / filters | Not functional; card and facet data are static | `ShopSection.tsx`, `ArtworkCard.tsx`, `FacetTile.tsx`; placeholder-content note in live page |
| Product detail / product selection | Not present in the inspected frontend | Frontend route inventory; attempted live detail route could not be fetched |
| Wall Studio / wall composition | Marketing explainer only in inspected homepage; no editor behavior verified or implemented in current frontend | `StudioSection.tsx`; no wall-editor route/component in current frontend |
| Cart / checkout / contact | Inspected source disables cart and has no frontend flow; footer contact is non-interactive | `SiteHeader.tsx`, `Footer.tsx`, frontend route inventory; Production SHA reported matching by Vercel inspector details supplied in this turn |
| Localization | English and Egyptian Arabic copy are present; document direction is set by locale in source | Live `/en` and `/ar` content and `[locale]/layout.tsx` |
| WCAG 2.2 AA | **Not certified.** Positive foundations; unresolved keyboard/announcements/complete-journey coverage | Source review; no browser/screen-reader/axe session possible |
| Mobile/tablet/desktop | Responsive breakpoints exist in source; actual viewport layouts not measured | Source review only; no viewport emulation available |

## Evidence, method, and limitations

This report deliberately distinguishes **live observations** from **repository-only implementation**.

1. Retrieved the rendered live homepage at `/en` and `/ar`. Both returned bilingual homepage content, including the hero, collection cards, Wall Studio description and room/facet sections. Footer structure/content was also inspected in the repository (`Footer.tsx`); it was not independently evidenced by a screenshot.
2. Inspected the GitHub repository at `a472710…`; current `main` points at that revision. Reviewed the frontend route inventory, page/components, message files, CSS tokens and existing E2E tests.
3. Tried fetching likely storefront paths (`/en/shop`, `/en/studio`, `/en/cart`, `/en/checkout`, `/en/product/nile-at-dusk`). The page retrieval tool returned fetch errors for those paths. That is **not treated as proof of an HTTP 404**. The source route inventory does show no corresponding customer-facing route implementations; the repo’s routing E2E comments also explicitly state that `/shop` does not exist yet.
4. **Production provenance update.** The latest user message supplies Vercel Production inspector details: `READY`, commit `a4727105`, dated 2026-12-05 in `iad1`, with Payload migration and Next build completed. Its reported build route list includes `/{locale}` as the customer-facing page, a production-hidden `/{locale}/dev/kit`, `/admin`, and API/health/SEO routes; it lists no shop/product/cart/checkout frontend routes. This matches the GitHub `main` revision inspected, so the source findings below apply to the reported current Production build—not an earlier failed deployment. My direct Vercel connector could not retrieve the target project/deployment record (the project was not exposed in its connected-account listing); therefore this Production status, SHA and build-route evidence are attributed to the inspector details supplied in the latest user message, not represented as independently retrieved by me. Earlier PR preview checks are not used as proof of Production status.
5. **Screenshots:** no genuine screenshots are attached. The available page-inspection tool returns extracted page text, not a rendered image, and this environment has no browser/viewport capture runtime. I will not present generated images or code mockups as screenshots. Each finding below instead names its live evidence and/or source location. A screenshot-backed visual pass remains outstanding and should be rerun in a real browser at the listed viewport sizes before sign-off.
6. No purchase, form submission, checkout, drag-and-drop, or external contact action was attempted. Live interactivity could not be operated in a browser. Findings about handlers and controls are identified as source inspection, not claimed as successful or failed live clicks.

### Evidence index

- **L1 — Live English homepage:** `https://art-reflection.vercel.app/en`; rendered content includes “See it on your wall…”, the two hero CTAs, “The Wall Studio”, placeholder product cards/prices, room tiles and a claim that the art arrives framed and ready to hang.
- **L2 — Live Arabic homepage:** `https://art-reflection.vercel.app/ar`; Arabic copy and catalogue labels/prices are present, and the page text is localized.
- **R1 — Current repo frontend routes:** `src/app/(frontend)/[locale]/page.tsx` and route inventory. The only customer-facing page route is the locale home page; other frontend files are loading/error/not-found and a dev-only kit.
- **R2 — Header/menu/language:** `src/components/layout/SiteHeader.tsx`, `MobileNav.tsx`, `LanguageSwitch.tsx`.
- **R3 — Hero/Wall Studio:** `src/components/content/Hero.tsx`, `StudioSection.tsx`.
- **R4 — Shop/facets/tiles:** `src/components/content/ShopSection.tsx`, `ArtworkCard.tsx`, `FacetTile.tsx`, `home-mock-data.ts`.
- **R5 — Footer:** `src/components/layout/Footer.tsx`.
- **R6 — Locale/theme/accessibility primitives:** `src/app/(frontend)/[locale]/layout.tsx`, `src/styles/globals.css`, `src/messages/en.json`, `src/messages/ar.json`.
- **R7 — Tests:** `e2e/smoke.spec.ts`, `e2e/routing.spec.ts`, `e2e/seo.spec.ts`.

## Numbered findings

Severity scale: **P0** = launch blocker when presented as a live store; **P1** = major journey/trust/accessibility break; **P2** = meaningful friction or quality gap; **P3** = polish. The numbered findings below describe the pre-remediation baseline at `a4727105`; use the remediation progress section above for current branch status. “Live” means evidence in the retrieved production URL; implementation claims are source findings. Production SHA/status is attributed to the supplied Vercel inspector evidence, as explained above.

### Visual findings

**V1 — P1 — The first screen promises product-in-room preview, but the journey lands on an explainer.**  
**Evidence:** L1/L2; R3. The hero headline says “See it on your wall before it’s on your wall” and the primary CTA says “Start a wall”; the target is the `#studio` section. That section is headings, stats and three informational steps, not a usable wall canvas in the inspected frontend. The mismatch is a high-expectation/low-reward moment before product discovery. The same promise appears in Arabic.  
**Type:** visual hierarchy + functional expectation. **Live wording; implementation detail from source.**

**V2 — P1 — Placeholder prices/artists are presented in the same visual language as retail product data.**  
**Evidence:** L1/L2 show “Placeholder”/“نموذج مؤقت”, “New” badges and prices; the page also states the artwork, names and prices are placeholders. `home-mock-data.ts` documents that titles, artist names, alt text, prices and “New” flags are prototype data. Source count: 22 cards, 19 with `isNew: true`; the badge therefore distinguishes only 3 items as not new and loses most of its informational value. The disclosure is easy to miss relative to the product-card grid and price badges.  
**Type:** visual hierarchy + trust/conversion. **Live and source-confirmed.**

**V3 — P2 — Product art is shown as a small set of repeated mock listings, with no product-context imagery or specification hierarchy.**  
**Evidence:** L1/L2 show artwork thumbnails, artist/category labels and “from” prices but no frame/size/material details or detail-view affordance. R4 shows the static card structure. Image quality, crop consistency, frame realism and perceived print fidelity cannot be pixel-rated from the text-only capture; do not treat this as an image-quality measurement.  
**Type:** product presentation. **Live text + source; visual quality itself unverified.**

**V4 — P2 — Long-page sequence makes shopping secondary to a large hero/brand story.**  
**Evidence:** L1/L2 place hero imagery and collection gallery, a long Wall Studio section, a statement panel, then the priced shop cards and facets; the header points to anchors rather than separate catalog/product surfaces (R1/R2/R3/R4). A shopper must use the hero’s collection CTA or navigate a long page to reach priced items.  
**Type:** visual hierarchy / conversion. **Live content order and source.**

**V5 — P2 — Some decorative-looking category and room imagery is captioned like a choice, but is inert.**  
**Evidence:** L1/L2 render Calm/Warm/Bold/Minimal and Living room/Bedroom labels. R4 implements each as a `div`, not a link/button; the two room ideas in `RoomsSection.tsx` are also `div`s. Users can reasonably read these as clickable discovery tiles.  
**Type:** visual affordance + functional. **Source-confirmed; click behavior not browser-operated.**

### Structural / information-architecture findings

**S1 — P0 — This is not yet an end-to-end storefront: no product detail, cart or checkout route is implemented in the inspected frontend.**  
**Evidence:** R1 lists the customer-facing route tree; it contains the locale homepage but no product/shop/cart/checkout/contact page. Live retrieval of the likely paths failed (not interpreted as status codes); `e2e/routing.spec.ts` explicitly comments that `/shop` has no real page yet. The header renders a disabled “Cart (0)” control (R2).  
**Impact:** no way to select a product, configure it, add it, pay, or complete an order. Treat as a release blocker if the URL is intended to sell. **Repo-confirmed; actual production commit remains unknown.**

**S2 — P1 — Search, filters, sort, pagination and result count are absent from the real user-facing shop.**  
**Evidence:** L1/L2 show a fixed card list and mood/room tiles; R4 contains a static `homeArtworks` loop and inert `FacetTile` presentation. Translation messages include a `count` string, but no live search/filter control appears in the page or source component.  
**Impact:** “browse by mood, room or colour” is asserted by the Studio copy but cannot be carried out. Users have no scalable way to narrow or compare the catalog. **Live + source.**

**S3 — P1 — Wall Studio, real-scale preview and gallery-wall composition are not present as interactive experiences.**  
**Evidence:** L1/L2 describe drag-and-drop, real sizes, templates and nail-position maps. R3 has only static stats and numbered explanatory cards; R1 has no Wall Studio route and the inspected frontend has no wall composition component. No actual drag/drop, wall measurement, size/scale calibration, composition, share/save, or wall-to-cart behavior was verified.  
**Impact:** this is the brand’s differentiator and the primary CTA, so leaving it as explanatory copy is a large trust and conversion gap. **Repo-confirmed; actual production commit unknown.**

**S4 — P1 — Contact and support information are missing; the footer Contact label is not a usable contact link.**  
**Evidence:** R5’s inspected footer offers brand/tagline and shop/studio/contact labels; it implements Contact as a `span aria-disabled="true"`, not a link. No support channel, business address, policy link or order-help path is present in that source. Footer content was not separately available in the extracted live-page text.  
**Impact:** shoppers cannot resolve product, delivery, payment or damage questions before purchase. **Live structure + source.**

**S5 — P1 — Delivery and returns claims lack operational detail and policy context.**  
**Evidence:** L1/L2 promise “delivered framed and ready to hang” and mention a hanging map; the inspected footer source has no delivery/returns/privacy/terms information (R5). These are claims, not verified service behavior; no checkout or delivery quote was available to inspect.  
**Impact:** Egyptian shoppers cannot determine governorate coverage, shipping cost/timing, COD/payment options, damage/return handling, packaging, or support. **Live + source; actual fulfillment unverified.**

**S6 — P2 — Navigation is a landing-page anchor map rather than a scalable commerce information architecture.**  
**Evidence:** R2 links Shop, Studio, Rooms and About to `#shop`, `#studio`, `#rooms`, `#about`; only the homepage route exists in R1. Language switching is available and preserves path/query in source, but product/category context does not yet exist.  
**Impact:** there is no persistent catalog/category/product hierarchy or direct route users can share/bookmark for a product or gallery wall. **Source-confirmed.**

### Functional and state findings

**F1 — P0 — The primary shop cards do not open a product or expose a purchase action.**  
**Evidence:** R4’s `ArtworkCard` is a non-interactive `div` containing an image/title/artist/price; there is no link, button, selection state or handler. The card can look like a product target, but no purchase path follows.  
**Impact:** product discovery dead-ends. **Source-confirmed; no browser click claim.**

**F2 — P0 — Cart is explicitly disabled, with no explanation or alternate purchase path.**  
**Evidence:** R2 sets the cart button `disabled` and `aria-disabled="true"`; its translated label says “Cart (0)”/“السلة (0)”.  
**Impact:** shoppers encounter a visible commerce affordance that cannot be used. **Source-confirmed.**

**F3 — P1 — The mood/room tiles cannot filter, navigate or update results.**  
**Evidence:** R4 uses non-interactive `div`s. There is no result state, clear-filter behavior, empty result message or loading/error result state in the inspected shop.  
**Impact:** category visual affordance produces a dead end. **Source-confirmed.**

**F4 — P1 — No product configuration, inventory, price/total calculation, shipping estimate, payment, order confirmation or recovery states can be audited because the journey is absent.**  
**Evidence:** R1 route inventory and static homepage components. The provided UI copy includes placeholder prices; no transaction was attempted.  
**Impact:** there is no order journey or usable failure/success recovery to test. This is an **unimplemented surface**, not an observed checkout defect. **Source-confirmed.**

**F5 — P2 — Mobile navigation disclosure has no explicit close-on-selection or Escape handling.**  
**Evidence:** R2 `MobileNav.tsx` toggles the menu and exposes `aria-expanded`/`aria-controls`, but its child links do not call a close callback and the component contains no Escape-key listener.  
**Impact:** after choosing an anchor on a small screen, the expanded menu may remain open; keyboard users have no explicit Escape shortcut. Verify in browser before treating exact rendered behavior as confirmed. **Source-only.**

**F6 — P2 — Loading/error/not-found copy exists, but commerce-level states and action feedback are not designed.**  
**Evidence:** common messages define loading, not-found and retry labels; the frontend has locale loading/error/not-found boundaries. The inspected shop has no query result, add-to-cart, empty-cart, checkout-validation or payment-success/error state.  
**Impact:** localizing generic error text alone does not provide actionable, recoverable commerce states. **Source-confirmed.**

### Accessibility findings (WCAG 2.2 AA review)

**A1 — P1 — Keyboard and assistive-technology purchase task cannot be completed because the core journey is missing.**  
**Criteria:** WCAG 2.1.1 Keyboard, 2.4.3 Focus Order, 4.1.2 Name/Role/Value.  
**Evidence:** S1/F1/F2: no navigable product detail/cart/checkout and a disabled cart. This is a task-level accessibility blocker as well as a functional blocker. **Repo-confirmed.**

**A2 — P1 — Static category/product tiles have no actionable semantics despite their selection-like appearance.**  
**Criteria:** WCAG 1.3.1 Info and Relationships, 2.1.1 Keyboard, 4.1.2 Name/Role/Value.  
**Evidence:** R4 uses `div` wrappers for artwork cards and facet tiles, with labels and images but no anchor/button semantics. A screen reader receives content, not a category action; keyboard users cannot activate it. **Source-confirmed.**

**A3 — P2 — Visible focus treatment is inconsistent or not explicitly specified for some interactive controls.**  
**Criteria:** WCAG 2.4.7 Focus Visible (2.2 AA), 2.4.11 Focus Not Obscured (2.2 AA).  
**Evidence:** explicit `focus-visible` classes exist on the skip link, hero CTAs and primary nav links; `MobileNav` button and language links have no explicit focus-visible class in R2. No actual browser focus ring, contrast or sticky-header occlusion was captured, so this is a source risk requiring a rendered keyboard check, not a claim that browser defaults are invisible. **Source-only risk.**

**A4 — P2 — Mobile menu interaction needs a complete keyboard model and tested focus return.**  
**Criteria:** WCAG 2.1.1, 2.4.3, 2.4.11, 4.1.2.  
**Evidence:** R2 exposes the expanded state correctly, but source has no Escape close/focus restoration. Because it is an inline disclosure rather than a modal, a focus trap is not required; close-on-selection and predictable focus behavior still need testing. **Source-only.**

**A5 — P2 — Bidi isolation and localized price formatting are not explicit.**  
**Criteria:** WCAG 1.3.2 Meaningful Sequence, 3.1.2 Language of Parts.  
**Evidence:** Arabic content includes Latin-style price numerals and `EGP`/Arabic currency text in inline spans (R4 and live L2); the document direction is correctly `rtl` and its language is `ar` (R6). No `<bdi>` or per-fragment `dir` is used for price/currency in the inspected card. Mixed-script order should be verified with actual browser rendering and screen readers, and then formatted using locale-specific currency/explicit bidirectional isolation. **Source risk; visual manifestation unverified.**

**A6 — P2 — Live announcements and state changes are untested and do not yet exist for discovery or purchase.**  
**Criteria:** WCAG 4.1.3 Status Messages.  
**Evidence:** the current homepage has no asynchronous search/filter/cart result state. No `aria-live` feedback for result counts, cart updates, validation or order status is present in the inspected shop (R4). **Unimplemented surface.**

**A7 — Positive foundation, not a conformance finding — Document locale/direction and core landmarks are set.**  
**Evidence:** R6 sets `<html lang="en"|"ar" dir="ltr"|"rtl">`; homepage has a skip link, `<main id="main">`, semantic headings and navigation; CSS has `prefers-reduced-motion` treatment. This reduces risk, but no full-page axe/AT pass was run.

**A8 — Positive foundation, not a conformance finding — Core palette pairs meet calculated text contrast targets in source tokens.**  
**Evidence:** token color contrast computed from `globals.css`: ink on ground **16.43:1**, secondary ink on ground **6.49:1**, accent on ground **5.54:1**, on-accent on accent **5.70:1**, muted-on-dark on dark **8.83:1**, and on-dark on dark **16.98:1**. These exceed 4.5:1 for normal text, for these exact flat color pairs. This is not a complete contrast audit (opacity overlays, photographs, hover/focus states, disabled controls and actual antialiasing remain untested).

**A9 — P1 — The continuous marquee has no keyboard-operable pause control; reduced-motion handling accelerates rather than removes its motion.**  
**Criteria:** WCAG 2.2.2 Pause, Stop, Hide; WCAG 2.3.3 Animation from Interactions (AAA, an additional target).  
**Evidence:** `Marquee.tsx` runs an infinite 32-second animation and pauses only on hover; it is not keyboard-operable. `globals.css` changes every animation duration to `0.01ms` under `prefers-reduced-motion` but does not disable animations or clear delays. The marquee can therefore cycle extremely rapidly for motion-sensitive users; hero word/frame animations can remain delayed. The marquee is `aria-hidden`, but that does not remove visual motion. **Source-confirmed.**

**A10 — P2 — The Dev Kit accepts 3:1 contrast for `ink-3` but uses that color on small text.**  
**Criteria:** WCAG 1.4.3 Contrast (Minimum).  
**Evidence:** calculated `ink-3` contrast is **3.19:1** on ground and **3.57:1** on white, below 4.5:1 for normal text. The Dev Kit uses `text-ink-3` at 0.7rem, 0.75rem and `text-xs`; its contrast table checks that pair against a 3:1 large-text threshold, while those samples are not large text. The route is production-gated with `notFound()`, so this is a development-surface/design-system issue, not a customer-facing Production claim. **Source-confirmed.**

**A11 — P2 — Arabic primary-navigation accessible name means “Home page,” not “Primary navigation.”**  
**Criteria:** WCAG 2.4.6 Headings and Labels.  
**Evidence:** `messages/ar.json` sets `nav.primary` to `الرئيسية` (“home page”), and `SiteHeader.tsx` uses it as the navigation landmark’s `aria-label`. A translation such as `التنقل الرئيسي` (“main navigation”) is more accurate. **Source-confirmed.**

**A12 — P2 — Automated accessibility coverage is absent from the current E2E suite.**  
**Evidence:** `@axe-core/playwright` is present in dependencies, but the inspected `e2e/` tests cover smoke rendering, routing and SEO—not Axe, keyboard traversal, focus or screen-reader status. `playwright.config.ts` defines Desktop Chrome and Mobile Chrome projects (Pixel 7), which is useful responsive-test scaffolding but not evidence that accessibility checks were run. **Source-confirmed.**

## Information architecture, design system, mobile and RTL

### Information architecture

The site currently has an editorial landing-page sequence: **brand promise → aspirational art/gallery → Studio explanation → statement → static collection → mood/room imagery → footer**. This is a reasonable campaign/storytelling structure, but not enough for commerce. The required customer IA still needs explicit Shop/category/search, artwork detail/configuration, gallery wall, interactive Studio, cart, checkout, order confirmation/tracking, contact/help, delivery/returns/payment policies, and account or guest order lookup. Until those routes exist, “shop”, “studio” and “contact” are labels/anchors, not complete destinations.

### Design system and visual hierarchy

**Strengths in source:** cream/ink/terracotta/dark color roles are named as tokens; components use a consistent radius/shadow/spacing vocabulary; Latin display and Arabic/Latin body fonts are explicitly selected; the home cards and typography styles appear componentized. Token contrast arithmetic is strong for the combinations listed above.

**Gaps:** body copy and metadata frequently use compact 0.8–0.95rem styles; that is not automatically a WCAG failure, but readability must be checked at 200% zoom and in Arabic. The card system emphasizes placeholder labels/prices rather than real product decisions. More importantly, there is no shared interaction system for buttons, product links, selected filters, empty states, form validation, dialogs, cart updates or focus/disabled/pressed states to audit. The development kit is explicitly development-only and says only two shared components currently exist; it is not evidence that the storefront has a complete production component library.

No screenshot was available to judge actual spacing rhythm, visual balance, font rendering, responsive crops, image compression, card height alignment, hover/focus appearance, sticky-header overlap, or text wrapping. Those need a browser capture pass.

### Mobile / tablet / desktop

**Source-visible responsive behavior (not viewport-verified):** header menu is hidden/shown around the `md` breakpoint; the hero art grid is 2 columns on small screens and 4 from `md`; shop grid is 1 / 2 / 4 columns at default / `sm` / `lg`; facets are 2 columns, then 3 and 6; studio stats use 2 columns before 4. These are useful responsive primitives, not proof of a good layout at 320, 375, 768, 1024 or 1440 CSS px.

**Must verify:** no horizontal overflow at 320–390 px; safe-area insets; CTA wrapping; menu overlay/close behavior; Arabic line heights and long labels; footer link wrapping; 200% zoom; landscape mobile; 768–1024 tablet layout; sticky header while anchor-jumping; 44px practical tap targets and 24×24 CSS px WCAG minimum exceptions; image loading/LCP on constrained mobile networks. No actual viewport screenshot or interaction run occurred.

### Arabic RTL / English LTR

**Strengths:** both locales render distinct copy at `/en` and `/ar`; source assigns matching document language/direction and uses CSS logical `start`/`end` in key layouts. Arabic message strings exist for homepage sections; image alt text is localized for cards.

**Risks/gaps:** check mixed Arabic/Latin currency and numerals with `<bdi>`/locale-aware currency formatting; validate the visual direction of header order, language switch, badges, menu icon, breadcrumbs (once added), form labels, number inputs and price ranges; test Arabic wrapping at narrow widths and at text zoom. The current product copy explicitly says “fully mirrored”, but the complete product journey is absent, so the claim is not yet evidenced. No screenshot/screen-reader test was available to call a particular RTL visual defect confirmed.

## Prioritized remediation plan

### P0 — Make the product honest and make purchase possible

1. **Choose product mode:** if this is a concept teaser, label it clearly, remove or qualify the unimplemented Wall Studio/ready-to-hang purchase claims and disable-looking commerce affordances. If it is intended as a live store, gate launch on a complete end-to-end purchase path.
2. **Implement one real product from catalog to order:** published data → working card link → localized product detail → size/frame selection → live price/availability → cart → checkout/payment or clearly supported COD → confirmation/recovery. Do not show placeholder prices or fictitious artists in a live storefront.
3. **Keep release provenance verifiable:** Production is reported `READY` at `a4727105` by the supplied Vercel inspector details and matches the source inspected. Preserve that deployment record and repeat a production-alias smoke check after future releases; no new deployment repair is indicated by this audit.

### P1 — Restore discovery, the differentiator, and buyer trust

4. Make search, category/mood/room filters, sorting, result counts, clear filters and no-results states real controls.
5. Implement the promised Wall Studio: calibrated real-scale wall, layouts, frame/size choices, accessible non-drag alternatives, undo/reset, save/share, and wall-to-cart. If deferred, change copy and primary CTA to the actual available action.
6. Add gallery-wall detail, composition/fit information and a clear product-detail route.
7. Add visible contact/support, Egypt delivery coverage/cost/lead time, payment/COD availability, returns/damage policy, privacy/terms, and order tracking/help. Back claims with operational behavior.
8. Make cards and mood/room tiles semantic links/buttons with clear selected states, keyboard support, and accessible names.

### P2 — Accessibility, responsiveness and commercial polish

9. Define consistent focus-visible rings for every interactive component; implement and test menu close-on-selection, Escape where appropriate, and focus return. Add keyboard-operable marquee pause/resume and disable motion (including delayed hero animations) when reduced motion is requested; correct the Arabic primary-navigation landmark label.
10. Localize prices with locale-aware `Intl.NumberFormat`/currency and isolate mixed-direction fragments (`<bdi>`); test Arabic and English output with screen readers.
11. Design and test empty/loading/error/success states for search, product loading/configuration, cart, checkout, payment and order confirmation.
12. Run real screenshots and interaction checks at mobile/tablet/desktop breakpoints; check art crops, responsive grid, text zoom, reduced motion and image performance.

### P3 — Quality improvements

13. Add richer product imagery/context (frame closeups, size comparison, room scene, print/material detail), artist/story content, reviews/social proof and editorial collection curation once content is real.
14. Add direct category/product URLs, breadcrumbs, shareable gallery/Studio state, SEO metadata per route and analytics tied to discovery → detail → cart → order completion.
15. Run usability testing with Egyptian Arabic-first and English-first shoppers and users of keyboard, screen reader, low vision and motor-input assistive technology.

## Testable acceptance criteria

| ID / priority | Acceptance criteria (must pass before closing) |
|---|---|
| **S1/F1/F2 — P0: end-to-end commerce** | From `/en` and `/ar`, a shopper can keyboard- and touch-navigate a real product to detail, choose each available size/frame, see an accurate localized total, add/remove/update quantity in cart, complete the supported checkout method and reach an order confirmation. No placeholder artwork, artist or price is exposed in production. Automated E2E covers success, validation, unavailable item, payment failure, retry without duplicate order and order confirmation. |
| **Deployment provenance — already reported READY** | Vercel inspector evidence supplied for this audit reports Production `READY` at `a4727105`; this matches the reviewed `main` revision. Preserve the deployment record/SHA and rerun production smoke checks on future releases. Direct Vercel record retrieval was unavailable in this session, as documented above. |
| **A9 — P1: marquee and reduced motion** | A visible Pause/Resume control works by keyboard, pointer and touch; the marquee is paused by default when reduced motion is requested; hero text/images do not start hidden or wait through entrance delays under reduced motion; normal motion remains non-flashing and controllable. |
| **A10 — P2: Dev Kit contrast** | Any `ink-3` text below 18.66 CSS px normal/14 CSS px bold meets 4.5:1 against its actual background, or is replaced by a compliant token. Contrast tests use actual text size and color pairing, not a blanket 3:1 pass. |
| **A11 — P2: Arabic navigation name** | Arabic screen readers announce the primary nav landmark with a translation meaning “main navigation,” not “home page”; verify in at least one Arabic-capable screen reader. |
| **S2/F3 — P1: discovery** | Search, sort and filters work for real catalog data in both locales; filter state is reflected in URL and restored on refresh; result count and clear-all update; no-results and error states provide an actionable reset/retry; all controls have labels, keyboard operation and visible selected state. |
| **S3 — P1: Studio and wall preview** | Users can create a wall with a template and from blank, change real measurements, place/remove/reorder art, choose frames/sizes, see scale and total cost update, undo/reset, save/share and transfer the same configuration to cart. Every drag action has an equivalent keyboard/tap control and accessible status announcements. Scale is tested against measured physical dimensions within a documented tolerance. |
| **S4/S5 — P1: trust and support** | Footer/header expose working contact/support and policy routes. Delivery coverage, fees, delivery estimate, payment methods/COD eligibility, damage/return terms and privacy/terms are visible before checkout and consistent with server-calculated checkout data. Each route has English and Arabic content and a working support response path. |
| **V5/A2 — P1: semantic category and product affordances** | Product cards and category/room tiles are anchors/buttons with a meaningful accessible name and focus indicator; activation works by Enter/Space as appropriate and has a real destination/action. Automated accessibility tree assertion confirms no apparent action is a non-interactive `div`. |
| **F5/A3/A4 — P2: mobile nav and focus** | At 320–430 px, menu opens/closes by keyboard and touch, `aria-expanded` is accurate, selecting a destination closes it and places focus predictably, Escape closes when menu is open, and focus returns to the menu trigger. All controls have a clearly visible focus ring with ≥3:1 contrast against adjacent colors and are not obscured by the sticky header. |
| **A5 — P2: bidi and currency** | Arabic prices use Egyptian currency formatting consistent with business rules; numbers/currency are bidi-isolated; screen reader announces amount and currency in logical order in Arabic and English; verified in at least one desktop and one mobile browser at narrow widths. |
| **F6/A6 — P2: states and status** | Search, product, cart, checkout and payment expose loading, empty, validation, success and recoverable failure states. Dynamic result/cart/payment updates are announced without stealing focus; errors identify the field and correction, persist until fixed, and do not erase valid input. |
| **Responsive / RTL — P2** | Browser screenshots and interaction tests pass at 320×640, 375×812, 768×1024, 1024×768 and 1440×900 for both `/en` and `/ar`; no horizontal overflow, clipped content, overlap or unusable controls. At 200% zoom and reduced-motion preference, core content/actions remain usable. RTL visual order and reading/focus order agree. |
| **Visual product confidence — P3** | Each real product has a high-resolution artwork image, accurate crop, frame/material closeup, at least one room-context image, useful alt text (or decorative treatment where appropriate), and a dimension/scale visualization; image loading is responsive and does not shift the page materially. |

## Release recommendation

**Do not describe the current experience as a functioning e-commerce storefront until P0 criteria are met.** The homepage can work as a clearly labeled early-access/brand teaser, but its strongest claims—real-scale preview, composition and ready-to-hang purchase—currently exceed the inspected experience. Before an accessibility sign-off, repeat this audit with a browser that can capture genuine screenshots and operate the actual production deployment, then run keyboard-only, screen-reader, zoom/reflow, axe/WCAG checks and transaction tests against the verified production SHA.
