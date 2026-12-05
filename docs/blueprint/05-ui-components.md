# 05 · UI components

We build components; pages are compositions of them. This document covers:
- the token roles components use;
- the inventory, with phase and story for each component;
- deep specs for the components the product depends on;
- page compositions, states, copy and accessibility.

**Status of visual values.** Values marked *proposed* are only starting points, so that DS-01 can begin. The Direction phase (F-05, the studio UI/UX system §2–3) replaces them in `DESIGN.md`. Components consume role names, not values, so a value change never touches a component.

## 1. Rules every component follows

1. **Tokens only.** No raw hex, no px values outside the scale, no ad-hoc shadows. Lint rejects hex colors and arbitrary Tailwind values outside `src/styles/` and `src/components/physical/`. Physical components set computed geometry as inline styles.
2. **Logical properties only.** Use `ms- me- ps- pe- start- end- text-start border-s rounded-e`. `ml-`, `left-`, `text-left` and friends are lint errors outside `src/components/physical/`.
3. **Physical renders never mirror (D14).** `FramedArtwork`, `WallRenderer`, `RoomPreview`, the Studio canvas, hanging-map drawings and size-guide silhouettes live in `src/components/physical/` and render inside `dir="ltr"`, in millimetres times a scale.
4. **No hard-coded strings.** Copy comes from `messages/{en,ar}.json` (next-intl, ICU format) or from the CMS.
5. **Every interactive component ships all of its states:**
   - default, hover and focus-visible;
   - active (buttons scale to 0.97 on press);
   - disabled, with the reason given when it isn't obvious;
   - loading (keep the label and add a spinner);
   - error.
6. **One primary action per view**, at most one secondary.
7. **Sentence case** everywhere. No ALL CAPS, tracked eyebrows or `A · B · C` label strings. Numbering appears only on real sequences: the Discover → Create → Collect spine, and the three checkout sections.
8. **Art is untouchable.** Never crop, round, tint, filter or cover it with text or badges. Art, frames and room photos have radius 0.
9. **Numbers.** Western digits in both languages (D07). Use `tabular-nums` for prices, sizes, order numbers and tables. Format only through `src/lib/format` (§3).
10. **Motion.** Movement and size change only through `transform` and `opacity`; colors and borders may transition on hover and focus. Never `transition: all`. Durations come from the tokens (§2); exits are faster than entrances; hover effects sit inside `@media (hover: hover)`. Always respecting `prefers-reduced-motion`. One orchestrated moment per page.
11. **Dev kit.** Every component has an entry in `/{locale}/dev/kit`, which returns `notFound()` in production. Playwright takes visual snapshots there in both directions.

## 2. Tokens

The names below are the API. F-05 builds OKLCH ramps around them and re-checks contrast. The ratios listed are computed against `ground`.

### Color roles

**Confirmed vs. still-proposed.** `ground`, `ink`, `ink-2`, `ink-3`, `accent`, `accent-strong`, `on-accent` were confirmed informally (D22, `DESIGN.md`) when the Home page was built from an already-approved prototype, ahead of a formal F-05 run — their values below now match `DESIGN.md` exactly, not the original proposal. `tile`, `editorial` and `focus` are still only proposed: nothing built so far needs them.

| Token | Role | Value | Notes |
|---|---|---|---|
| `--color-ground` | Page background behind art | `#F4F2EE` | **Confirmed**, warm cream — not the near-white originally proposed here specifically to avoid "cream + serif + terracotta" (01 › Notes for the Direction phase). See the conflict note in `DESIGN.md` |
| `--color-surface` | Raised panels, drawers, sheets, dialogs | `#FFFFFF` | Separated from ground by hairlines, not shadows |
| `--color-surface-sunken` | Input fills, trays, skeletons | `#ECE8E1` | **Confirmed** |
| `--color-tile` | Wall tone behind framed renders in grids and cards | `#EFEEEA` | Proposed; unused until `FramedArtwork` (DS-04) |
| `--color-editorial` | Warm ivory for story blocks, About, journal features and packaging | `#F3EEE4` | Proposed; unused until a later content story |
| `--color-ink` | Primary text and icons | `#17140F` | **Confirmed**, ≈ 17.9 : 1 on ground |
| `--color-ink-2` | Secondary text | `#5B5650` | **Confirmed**, ≈ 7.1 : 1 on ground |
| `--color-ink-3` | Muted text: captions, helper text | `#8C877F` | **Confirmed**, ≈ 3.9 : 1 — large text / UI only, not body |
| `--color-line` | Hairlines and dividers | ink at 10% | `color-mix(in oklab, var(--color-ink) 10%, transparent)` |
| `--color-line-strong` | Input and control borders | ink at 22% | **Confirmed**, `color-mix(in oklab, var(--color-ink) 22%, transparent)` |
| `--color-accent` | The primary action, selection; a terracotta-red confirmed from the prototype, not the Egyptian-blue originally proposed here | `#B23324` | **Confirmed**, ≈ 5.9 : 1; on-accent text ≈ 7.3 : 1. See the conflict note in `DESIGN.md` |
| `--color-accent-strong` | Hover and pressed accent | `#8E2419` | **Confirmed** |
| `--color-on-accent` | Text and icons on the accent | `#FFF3EF` | **Confirmed** |
| `--color-focus` | Focus ring | = accent | Proposed |

Two further roles the base table above didn't anticipate, confirmed for dark section variants (hero, rooms, footer — not a site-wide dark mode; the note below about dark mode still holds): `--color-dark` (`#120F0C`), `--color-dark-surface` (`#221D17`), `--color-on-dark` (`#F6F1E8`, ≈ 15.8 : 1 on dark), `--color-on-dark-muted` (`#B9AFA0`, ≈ 8.0 : 1 on dark). Full detail in `DESIGN.md`.

Semantic pairs (foreground on background ≥ 4.5 : 1):

| Role | `fg` | `bg` | `border` | Ratio |
|---|---|---|---|---|
| Success | `#1E6B3A` | `#EAF4EC` | `#B9D9C2` | ≈ 5.8 : 1 |
| Warning | `#7A4D00` | `#FBF3E0` | `#EBD39A` | ≈ 6.6 : 1 |
| Error | `#A3261E` | `#FBEAE8` | `#EFC0BB` | ≈ 6.3 : 1 |
| Info | `#1034A6` | `#ECEFFA` | `#BFCBEE` | ≈ 8.9 : 1 |

The `border` column is for banners and callouts only. An invalid input's border turns `error.fg` (about 7 : 1), with the message and icon, not the lighter `error.border`.

**Dark mode:** not in P1. Art is judged on a gallery-white ground, and a dark storefront changes how colors read. Tokens are named by role, so a dark theme can be added later without touching components. The admin keeps Payload's own themes. Until a dark theme exists, `:root` sets `color-scheme: only light` and the layout sends `<meta name="color-scheme" content="only light">`, so native controls stay light on a phone whose system theme is dark; QA checks the product page and checkout with the phone's dark mode on.

### Content colors (data, not tokens)

These describe physical things, so production and curators can change them without a deploy.

| What | Source | Seed values |
|---|---|---|
| Frame swatches and textures | `frame-profiles` (`swatchHex`, `textureImage`) | Black `#1A1A1A` · White `#F4F4F2` · Oak `#C49A6C` · Walnut `#5B3B28` |
| Mount colors | `mount-options` (`hex`) | White `#FAFAF7` · Cream `#EFE7D6` |
| Wall colors (gallery-wall renders, Studio) | `site-settings.wallColors` | White `#F5F5F2` · Warm white `#F1ECE3` · Greige `#D8D2C6` · Sage `#B9C0AB` · Clay `#C8A894` · Charcoal `#3B3B39` |

### Type

**Families — confirmed (D22, `DESIGN.md`), ahead of a formal F-05 run.**
- **UI and body: IBM Plex Sans Arabic with IBM Plex Sans** `[biz]`. The product speaks in sizes and prices: Plex has true tabular figures, real Arabic weights and a calm, precise voice that stays behind the art.
- **Display (editorial headlines, collection and artwork titles): Fraunces**, italic, Latin only — none of the three candidates originally listed here. Arabic headings don't get a separate display face at all: they use IBM Plex Sans Arabic at weight 700, no italic (CLAUDE.md: no italic or uppercase styling on Arabic). Loaded via `next/font/google`.
- **Excluded:** Cairo and Tajawal, unless the brand adopts them (studio rule). Verify each font's license covers web, print and packaging before choosing.

**Roles.** Arabic overrides apply through `:lang(ar)`.

| Role | Latin size / line height | Arabic size / line height | Weight | Use |
|---|---|---|---|---|
| `display` | `clamp(40px → 72px)` / 1.05, tracking −0.02em | same size / 1.3 | 400–500 | Home hero, collection heroes |
| `h1` | `clamp(32px → 48px)` / 1.1, −0.015em | / 1.35 | 500 | Page titles, artwork title |
| `h2` | `clamp(24px → 28px)` / 1.2, −0.01em | / 1.45 | 500 | Section titles |
| `h3` | 20px / 1.3 | / 1.5 | 500 | Card groups, panel titles |
| `body` | 16px / 1.55 | 17px / 1.75 | 400 | Running text; measure ≤ 68ch |
| `small` | 14px / 1.5 | 15px / 1.7 | 400 | Card meta, helper text |
| `caption` | 13px / 1.4 | 13px / 1.6 | 400 | Legal, image credits |
| `label` | 15px / 1.2 | 15px / 1.4 | 500 | Buttons, form labels, chips |

- Arabic letter-spacing is always 0. No faux bold or italics in Arabic, and no uppercase styling: emphasize with weight or color.
- Headings use `text-wrap: balance`; body text uses `text-wrap: pretty`.
- Prices, dimensions, order numbers and tables use `font-variant-numeric: tabular-nums`.

### Space, layout, shape, depth, motion

| Group | Tokens (proposed) |
|---|---|
| Space | **Confirmed (D22, `DESIGN.md`):** 4px base, 4 · 8 · 12 · 16 · 24 · 32 · 40 · 48 · 64 · 96 · 128 (`DESIGN.md` adds the 40px step this table didn't list). Smaller gaps inside groups, larger between groups |
| Layout | Columns 4 / 8 / 12 · gutters 16 / 24 / 32 · page margins 16 / 24 / 40 · content max 1440px · reading column 680px |
| Breakpoints | `sm` 640 · `md` 768 · `lg` 1024 · `xl` 1280 · `2xl` 1440; screenshots at 360, 390, 768, 1024, 1440 |
| Radius | `--radius-0` 0: art, frames, images, room scenes · `--radius-1` 2px: buttons, inputs, chips, tiles · `--radius-2` 6px: menus, popovers, toasts · `--radius-3` 12px: dialogs, sheet tops · swatches are circles · nested radius = outer − padding. **Home page scope only (D22):** the confirmed port uses `DESIGN.md`'s `--radius-sm/md/lg` (4/8/20px) for buttons, cards and tiles instead, and rounds the placeholder catalog cards' image corners via the card wrapper — in tension with "art is untouchable" below until `FramedArtwork` (DS-04) settles the real rule for product renders |
| Depth | Hairlines before shadows. **Confirmed (D22, `DESIGN.md`):** three shape-specific tokens are built and in use — `--shadow-card`, `--shadow-tile`, `--shadow-frame` — not the single generic `--shadow-overlay` proposed here. `--shadow-overlay` (`0 12px 32px -8px rgb(28 27 25 / .18)`, for drawers/sheets/popovers) stays proposed: nothing built yet needs it. Frames use the physical shadow model (§5.1) |
| Layers | Header 40 · sticky bars 30 · drawers and sheets 50 · dialogs 60 · toasts 70 |
| Motion | **`--ease-out` confirmed (D22, `DESIGN.md`) as `cubic-bezier(0.16, 1, 0.3, 1)`**, not the `(0.23, 1, 0.32, 1)` proposed here. `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)` for things moving on screen (re-flow, reorder) — still proposed, unused. · `--dur-press` 120ms · `--dur-fast` 160ms: hover, tooltips, toggles · `--dur-base` 220ms: menus, popovers · `--dur-slow` 320ms: drawers, sheets and dialogs opening, 200ms closing · page moment ≤ 800ms in total, 60ms stagger. Under `prefers-reduced-motion: reduce`, every duration token is 0ms |
| Icons | Lucide, 20px, stroke 1.5, `currentColor`; `aria-hidden` unless standalone. Only directional icons mirror |

## 3. Bilingual and RTL rules (component level)

- **Document:** `<html lang="ar" dir="rtl">` or `<html lang="en" dir="ltr">` from the locale segment.
- **Primitives:** the locale layout wraps the app in Radix `DirectionProvider` with the page's direction, so arrow keys in radio groups, tabs, toggle groups and menus follow what the eye sees (in Arabic, Left = next). Physical components keep physical keys (D14). Playwright presses ArrowLeft in the Configurator's size group on `/ar` and expects the next size.
- **Foreign words inside a page:**
  - CMS fields carry their language. Text in the other language inside a page (an English title on an Arabic page, or the reverse) goes in `<bdi lang="en">`: `lang` alone sets pronunciation but doesn't isolate direction.
  - User-typed text inside a sentence (the search term in `search.none`, customer and wall names) is passed as a rich-text tag and rendered in `<bdi>`.
  - SKUs, order numbers, emails, phone numbers and Latin names go in `<bdi>`; strings of only digits and spaces use `<bdi dir="ltr">`.
  - Messages never contain literal phone numbers or codes: the example in `error.mobile` is a placeholder filled by `formatPhone`.
  - Phone and email inputs use `dir="ltr"` with `text-align: end`.
- **Dimensions:** always width × height. Write them in logical order and let the bidi algorithm display them; don't force LTR isolation. Arabic readers then read width first.
- **Signed amounts:** `Price` isolates the signed number, never the currency label: Arabic `<bdi dir="ltr">−285</bdi> ج.م`, so the currency stays on the same side as in unsigned prices; English stays `−EGP 285`. The minus sign is U+2212.
- **What mirrors:**
  - layout, drawers (the menu opens from the inline-start edge), steppers and progress;
  - carousels' next/previous direction;
  - directional icons: chevrons, arrows, back, undo/redo, send.
- **What never mirrors:**
  - physical renders (D14), logos, payment marks;
  - check, search, play and download icons;
  - numbers.
- **Text length:** allow every label to grow by 30%. Never give fixed widths to text containers. Clamp long titles to two lines.
- **Arabic punctuation and quotes:** `،` `؛` `؟` and «guillemets».
- **Alphabetical lists** (governorates, the artist filter) sort with `compareText`, never `Array.sort()` or the database's default collation.
- **Plurals:** ICU plural rules, with Arabic's six forms (§8).
- **Formatting helpers** (`src/lib/format`): deterministic, so server and client output match regardless of ICU version; unit-tested in both locales. Messages never format numbers or dates themselves: ICU `#`, `{n, number}`, `{d, date}` and next-intl's `useFormatter`/`getFormatter` print with the locale's default digits, which differ by locale tag and by the runtime's CLDR data (`ar-EG` can give ١٬٩٠٠). Plural branches select on the count but print it from this module; amounts, dates and ranges arrive pre-formatted. Helpers built on `Intl` pass `numberingSystem: 'latn'` and `timeZone: 'Africa/Cairo'`, and next-intl's own `timeZone` is set the same way.

| Helper | English | Arabic |
|---|---|---|
| `formatMoney(190000)` | EGP 1,900 | 1,900 ج.م |
| `formatMoney(-28500, { signed: true })` | −EGP 285 | −285 ج.م (only −285 isolated) |
| `formatDimensions(460, 634)` | 46 × 63.4 cm | 46 × 63.4 سم |
| `formatDate('2026-12-14')` | 14 Dec 2026 | 14 ديسمبر 2026 |
| `formatPhone('+201012345678')` | 010 1234 5678 | 010 1234 5678 (isolated) |
| `formatPercent(500)` (basis points) | 5% | 5% (isolated) |
| `formatOrderNumber(100245)` | #100245 | #100245 (isolated) |
| `compareText(a, b)` | `Intl.Collator('en')` | `Intl.Collator('ar')` |

Rules for these helpers:
- Money has no decimals unless the piasters are non-zero.
- Dimensions show at most one decimal, and a trailing `.0` is dropped.
- Dates use Egyptian Arabic month names.
- `formatPhone`, `formatOrderNumber`, `formatPercent` and signed `formatMoney` wrap their result in a left-to-right isolate (U+2066 … U+2069), so it keeps its order in plain text too (toasts, emails, `aria-label`s, WhatsApp text), not only inside `<bdi>` in JSX. Input values never carry these marks.
- Message strings never contain literal numbers, phone numbers or codes; they take a placeholder filled by the matching helper, as `error.mobile` does with `{example}` (§8).
- The dev kit shows each helper inside an Arabic sentence, and Playwright snapshots it.

## 4. Component inventory

Phase: **P1**, **P1 S** (Should), **P2**, **P3**. Stories are in [09](09-mvp-backlog.md). Folders: `ui/`, `layout/`, `physical/`, `catalog/`, `product/`, `walls/`, `commerce/`, `account/`, `content/` under `src/components/`.

### Foundations

| Component | What it does | Phase | Story |
|---|---|---|---|
| Theme, fonts, tokens | CSS variables from `DESIGN.md`, Tailwind theme, `next/font` with Arabic and Latin subsets | P1 | DS-01 |
| `Button` · `IconButton` · `Link` | Primary (accent), secondary (outlined ink), quiet (text); sizes `md` (44px) and `sm` (36px); loading keeps the label | P1 | DS-02 |
| `TextField` · `Textarea` · `PhoneField` | Visible label, hint, error, counter; `PhoneField` normalizes Arabic-Indic digits and Egyptian prefixes | P1 | DS-02 |
| `Select` · `Combobox` | Native select on mobile; combobox with type-ahead (governorate, city) | P1 | DS-02 |
| `Checkbox` · `RadioGroup` · `RadioCard` · `Switch` | Radix-based; `RadioCard` for payment methods | P1 | DS-02 |
| `SegmentedControl` | Mutually exclusive short options (size, mount) | P1 | DS-02 |
| `Swatch` | Color or texture circle in a 44px target, with a 1px inner `--color-line-strong` ring so light colors (White frame, white walls, white mount) keep a ≥ 3 : 1 edge; selected adds a 2px accent ring with a 2px gap and the name as visible text; every swatch has its name for screen readers | P1 | DS-02 |
| `Chip` | Filter chip (toggle) and removable active-filter chip | P1 | DS-02 |
| `Tooltip` · `Toast` · `Skeleton` · `Spinner` | Toasts: polite, one at a time, 5s and paused while hovered or focused; a toast with an action (*Undo*) stays until dismissed or replaced, and F8 (Radix's toast hotkey) moves focus to it. Skeletons mirror final layouts, fade in after 200ms and stay at least 300ms once shown, `aria-hidden` with `aria-busy` on their region, no shimmer (or a slow 1.2–1.6s one moved with `transform`). Spinners only inside buttons and on the payment return page | P1 | DS-02 |
| `Dialog` · `Drawer` · `BottomSheet` · `Popover` | Focus trap, Esc, return focus; sheets snap to half and full height | P1 | DS-03 |
| `Tabs` · `Accordion` · `Carousel` | Carousel: scroll-snap, buttons on desktop, no autoplay, "2 of 4" labels | P1 | DS-03 |
| `FramedArtwork` | The one renderer of a configured piece at true proportions (§5.1) | P1 | DS-04 |
| `ArtImage` | Art-safe image wrapper: never crops, LQIP placeholder, required `sizes`, renditions loader (08) | P1 | DS-04 |
| `Price` · `Dimension` · `DateText` · `Bdi` | Thin wrappers over `src/lib/format` | P1 | DS-05 |
| `EmptyState` · `ErrorState` · 404 · 500 | Say what happened and the next step; 404 shows search and a curated rail | P1 | DS-05 |
| `LiveRegion` · `VisuallyHidden` · `SkipLink` | Accessibility utilities | P1 | DS-05 |

### Layout and navigation

| Component | What it does | Phase | Story |
|---|---|---|---|
| `SiteHeader` | 64px desktop / 56px mobile; transparent over the home hero only when AA holds, solid after 24px scroll; cart count in a live region | P1 | DS-03 |
| `MegaMenu` | Shop menu (02 › Shop mega menu): disclosure on click and hover-intent, keyboard navigable | P1 | DS-03 |
| `MobileNav` | Drawer from the inline-start edge with the Shop accordion, Studio, Journal, Saved, Account, Help, Track, WhatsApp, language | P1 | DS-03 |
| `Footer` | Columns from 02, newsletter, payment methods, legal | P1 | DS-03 |
| `LocaleSwitch` | A link, not a select: names the other language in its own script ("عربي" / "English"), keeps path and query, sets `NEXT_LOCALE` | P1 | DS-03 |
| `Breadcrumbs` · `PageHeader` · `Section` | Page scaffolding; breadcrumbs emit `BreadcrumbList` structured data | P1 | DS-03 |
| `WhatsAppLink` | Context-aware support link (§5.11) | P1 | DS-03 |
| `ConsentBanner` | Essential cookies only until the visitor chooses; marketing pixels load after consent | P1 | CNT-05 |

### Catalog and discovery

| Component | What it does | Phase | Story |
|---|---|---|---|
| `ArtworkCard` · `ArtworkGrid` | §5.4; grid 2 / 3 / 4 columns; *Show more* with `?page=` | P1 | DSC-01 |
| `FilterBar` · `FilterSheet` · `ActiveFilters` · `SortMenu` | §5.5 | P1 | DSC-01 |
| `FacetHero` | Intro image, title and one line for a mood, room, style or color landing | P1 | DSC-02 / DSC-03 |
| `MoodTile` · `RoomTile` | Image tile with name and one line; five of each | P1 | DSC-02 |
| `CollectionCard` · `CollectionHero` | Editorial cover with title and point of view | P1 | DSC-04 |
| `ArtistCard` · `ArtistHero` | Portrait or studio photo, name, one line, works count | P1 | DSC-05 |
| `SearchOverlay` · `SearchResults` | Type-ahead across artworks, artists, collections; Arabic-normalized matching (06) | P1 | DSC-06 |
| `SaveButton` · `SavedGrid` | Heart toggle labeled "Save"/"Saved"; guest saves in local storage, synced on sign-in | P1 S | DSC-07 |

### Product page

| Component | What it does | Phase | Story |
|---|---|---|---|
| `ProductMedia` | Tabs *Framed · In a room · Details*; a swipeable carousel on mobile; full-screen zoom of the artwork (P1 S) | P1 | PDP-01 |
| `Configurator` | Size, frame, mount; final framed size; URL state (§5.2) | P1 | PDP-02 |
| `PriceBlock` · `LeadTime` | Price, made-to-order lead time, payment methods line | P1 | PDP-02 / PDP-03 |
| `StickyBuyBar` | Mobile bar with price and *Add to cart* once the main button scrolls away | P1 | PDP-02 |
| `SizeGuideDialog` | A4/A3/A2 framed, to scale above a 220 cm sofa silhouette; tip: "An A2 print is the size of four A4 sheets" | P1 | PDP-02 |
| `RoomPreview` · `ScenePicker` | Calibrated scenes at true scale (§5.3) | P1 | PDP-04 |
| `StoryBlock` · `ArtistBlock` · `DetailsAccordion` | Story on the editorial surface; artist; paper, print, frame, glazing, care, delivery and returns | P1 | PDP-05 |
| `AppearsInWalls` · `PairsWellWith` | Rails: gallery walls containing this piece; curated pairings | P1 | PDP-06 |

### Gallery walls (P1) and Wall Studio (P2)

| Component | What it does | Phase | Story |
|---|---|---|---|
| `WallRenderer` · `WallThumbnail` | Read-only render of a `WallDesign` on a wall color or inside a room scene (04 › §1) | P1 | GW-02 |
| `GalleryWallCard` | §5.6 | P1 | GW-04 |
| `WallSetOptions` · `WallPieceList` · `WallPriceSummary` | Frame and mount for every piece; pieces with sizes and final sizes; set price with the wall discount | P1 | GW-04 |
| `SwapSheet` | Alternatives with the same orientation and size (§5.6) | P1 | GW-05 |
| `AddWallButton` | *Add the whole wall to cart* (04 › §10) | P1 | GW-06 |
| `HangingMap` | Print page with the arrangement and nail positions (04 › §12) | P1 S | GW-07 |
| `StudioShell` · `StudioCanvas` · `ArtTray` · `Inspector` · `PieceSheet` · `PriceDock` · `TemplatePicker` · `WallSetup` · `ValidationSummary` · `ListView` · `NudgePad` · `ShareDialog` | Specified in 04 › §4–§11 and 04 › §16 | P2 | ST-* |

### Cart, checkout, orders

| Component | What it does | Phase | Story |
|---|---|---|---|
| `CartDrawer` · `CartPage` · `CartLine` · `CartSummary` | Opens on add; lines with config summary, final size, quantity (ungrouped lines only) | P1 | CHK-02 |
| `CartWallGroup` | §5.7 | P1 | CHK-02 |
| `PromoCodeField` | Applies a code; shows the saving or the reason it can't apply | P1 | PRC-06 |
| `CheckoutLayout` | One page, three numbered sections, sticky summary; no site navigation (logo, WhatsApp, language only) | P1 | CHK-03 |
| `ContactSection` · `AddressForm` | Mobile number first; Egyptian address (§5.8) | P1 | CHK-03 |
| `DeliverySection` | Zone fee, estimated arrival dates, parcel count note | P1 | CHK-04 |
| `OrderSummary` | Lines, wall groups, discounts, delivery, COD fee, total; collapsible on mobile | P1 | CHK-05 |
| `PaymentMethods` | §5.9 | P1 | CHK-06 / 07 / 08 |
| `InstaPayPanel` · `ReceiptUpload` | Transfer details and receipt upload on the confirmation page | P1 | CHK-07 |
| `PaymentReturn` | Resolves the gateway redirect: confirming → paid, failed or still pending | P1 | CHK-06 |
| `OrderTimeline` | §5.10 | P1 | CHK-09 |
| `TrackForm` | Order number + mobile number (`PhoneField`). The order number field uses `inputmode="numeric"` and `dir="ltr"`, and accepts "#", spaces and Arabic-Indic or Persian digits (normalized as in 06 §13) before lookup; rate limited | P1 | CHK-10 |
| Email templates | Order placed, payment received, transfer verified or rejected, order confirmed, shipped, delivered, sign-in link | P1 | CHK-11 |

### Account and content

| Component | What it does | Phase | Story |
|---|---|---|---|
| `LoginForm` · `CheckEmail` | Email magic link; no passwords | P1 S | ACC-01 |
| `AccountNav` · `OrderList` · `OrderDetail` | Orders with timeline, items, hanging map link, damage report | P1 S | ACC-02 |
| `AddressBook` | Reuses `AddressForm` | P1 S | ACC-03 |
| `ProfileForm` | Name, language, marketing consent | P1 S | ACC-04 |
| Home blocks: `HomeHero` · `SpineBlock` · `MoodRow` · `FeaturedCollection` · `GalleryWallRail` · `RoomRow` · `ArtistRail` · `ServiceFacts` · `JournalRail` | Ordered by the `homepage` global | P1 | CNT-01 |
| `HelpHub` · `HelpTopic` · `FaqAccordion` · `ContactPanel` | Answers first, WhatsApp second | P1 | CNT-02 / CNT-04 |
| `ArticleCard` · `ArticleBody` | Rich text with embedded, shoppable artworks | P1 S | CNT-03 |
| `LegalPage` | Terms, privacy, cookies | P1 | CNT-05 |
| `NewsletterForm` | Email + consent checkbox; double opt-in | P1 | CNT-06 |

The admin uses Payload's admin UI. Custom admin views follow Payload's design language, not storefront tokens ([07](07-admin-dashboard.md)).

## 5. Deep specs

### 5.1 `FramedArtwork` — `src/components/physical/framed-artwork`

The single renderer for a configured piece: product pages, cards, cart, room scenes, gallery walls, the Studio and the hanging map. Principle 2 (real scale, always) depends on it.

```ts
interface FramedArtworkProps {
  image: ArtImageSource;            // renditions, intrinsic size, LQIP, localized alt (06 › Media)
  config: ResolvedConfiguration;    // from resolveConfiguration() — all geometry in mm (06)
  frame: FrameAppearance | null;    // texture + swatch from frame-profiles; null = unframed
  mount: MountAppearance | null;    // color from mount-options
  sizing: { mode: 'fit' }                       // fills its box, keeps the outer aspect ratio
        | { mode: 'scale'; pxPerMm: number };   // physical scale: rooms, walls, Studio
  shadow?: 'none' | 'resting' | 'wall';         // default 'resting'
  glazing?: boolean;                // faint sheen; product hero only (default false)
  priority?: boolean;               // LCP: eager load, fetchpriority="high"
  sizes?: string;                   // required with mode 'fit'
}
```

**Geometry.** Every rect is centered in the outer rect, and positions are percentages of the outer rect, so the component scales without recomputing. The terms come from 06:
- `outer`: the final framed size.
- `sight`: what shows inside the frame.
- `window`: the visible artwork.
- `print`: the printed sheet.

| Layer (bottom → top) | Rect | Notes |
|---|---|---|
| Shadow | outer | Light from above. Offset and blur derive from `depthMm` × scale. Never mirrored |
| Frame face | outer minus sight | SVG with four mitred trapezoids. The texture tile is rotated 90° on the vertical sides; a 1px darker inner edge suggests the rebate |
| Mount board | sight minus window | Only when mounted. A 1.5mm bevel around the window: lighter on top, slightly darker below |
| Artwork | print, clipped by window | A real `<img>` (LCP-safe, has alt) positioned at the print rect and clipped to the window. Matches the physical result, unlike `object-fit: cover` |
| Glazing | sight | Optional diagonal sheen at ≤ 3% opacity |

An unframed print renders the print rect only, with a hairline and a resting shadow.

**Rules**
- Pure and isomorphic (no hooks), so it renders as a server component on pages and as a client component in the Studio.
- The frame and mount layers are `aria-hidden`; the image carries the artwork's alt text. The configuration is described by adjacent text, or in the Studio by the piece's label (04 › §16).
- Textures: one tileable texture per profile, ≤ 20 KB, AVIF/WebP. The product page preloads only the selected frame's tile.
- *Loading:* the frame renders at once and the window shows the LQIP. *Image error:* a neutral window with "Image unavailable".
- *Tests:* unit tests for the rect math; Playwright snapshots for every frame × mount × orientation at three sizes, in both directions (the snapshots must be identical).

### 5.2 `Configurator` — product page

```ts
type Config = { size: SizeCode; frame: FrameCode | null; mount: MountCode | null };

interface ConfiguratorProps {
  artwork: { id: string; availableSizes: SizeCode[]; orientation: Orientation; defaultConfig: Config; pricingTier: string };
  value: Config;                                  // controlled; the page syncs it to the URL
  onChange(next: Config): void;
  priceTable: PriceTable;                         // GET /api/pricing/table, cached
  availability: (c: Config) => Availability;      // 'standard' | { extendedDays: number } | { unavailable: reason }
}
```

**Anatomy, in order**
1. *Size:* segmented control A4 · A3 · A2, showing only `availableSizes` (06). Each option shows its print size: "29.7 × 42 cm".
2. *Frame:* swatches Black · White · Oak · Walnut, plus a *No frame* chip. The label reads "Frame: Oak".
3. *Mount:* segmented None · White · Cream. Disabled without a frame, with the helper "A mount needs a frame."
4. *Final framed size:* "Final framed size 46 × 63.4 cm". Hidden when unframed: the print size is then the final size.
5. *Price:* the price, then "Made to order · ships in 3–5 working days".
6. *Actions:* **Add to cart** (primary) · *Save* · "Questions about this piece? Message us on WhatsApp."

**Behavior**
- URL state follows 02 › rule 6. Use `router.replace` with `scroll: false`, omit defaults, and use `frame=none` for unframed.
- Choosing *No frame* clears the mount but remembers it, so it returns when a frame is chosen again.
- The price updates instantly from `src/lib/pricing` and the cached table (D16). Add-to-cart sends the configuration, never a price. If the server's price differs, the drawer shows "The price changed to {price}."
- Availability:
  - Materials short: the extended days show, as in 03 J1: "Made to order · ships in 8–10 working days".
  - Unavailable: the option is disabled and the reason is shown in text.
- A polite live region announces "EGP 1,900. Final framed size 46 by 63.4 centimetres", debounced by 500ms.
- Each group is a Radix `RadioGroup` inside the app's `DirectionProvider` (§3): arrow keys move visually (Left = next in Arabic), one tab stop per group, and visible group labels name them.
- No compare-at or struck-through prices: promotions apply only through real promo codes (principle 8). The "Prices include VAT" line appears once Q13 is answered.
- Analytics: `pdp_option_selected { field, value }`, `add_to_cart { sku, priceMinor, source: 'pdp' }` (08).

### 5.3 `RoomPreview` — calibrated room scenes (D12, P1)

One implementation serves a single piece (product page) and a whole wall (gallery wall page, home hero). Pieces are laid out by `src/lib/layout` and placed on a calibrated photo.

```ts
interface RoomPreviewProps {
  scenes: RoomScene[];              // 06 › Room scene: image, pxPerMm, anchor, furniture, free wall area
  sceneId?: string;                 // default: first scene matching the artwork's room tags
  pieces: PlacedPiece[];            // FramedArtwork props + position in mm (relative to the group)
  showDimensions?: boolean;         // dimension lines: "46 cm" under the art, "Sofa 220 cm"
  onSceneChange?(id: string): void;
}
```

**Placement**
- The photo fills a fixed-ratio box with `object-fit: cover` and an `object-position` that keeps the anchor in view.
- The effective scale is `scene.pxPerMm × renderedScale`, after accounting for the cover crop.
- The group's bottom center sits on `anchor` (mode `bottom`, above furniture), or the group's center sits on it (mode `center`, no furniture).
- If the group is larger than the scene's free wall area, keep the render and say "This size is larger than the wall in this scene", with a link to another scene.

**Rules**
- Pieces render with `shadow="wall"` and the scene's light tint (≤ 10%, P1 S), so they sit in the photo.
- Configuration changes carry across scenes and tabs (03 J1).
- Wrapped in `dir="ltr"` (D14). Dimension labels are localized and isolated with `<bdi>`.
- Alt text template: "{title} above a 220 cm sofa in a living room scene".
- Honesty line under the scene: "Shown at true scale. Colors vary by screen."
- Performance:
  - Scenes load only when the *In a room* tab opens (except the home hero).
  - The first scene's small rendition is preloaded on hover or focus of the tab.
- Photography and calibration requirements are in 07 › Room scenes. In short: straight-on, a measured reference in the shot, ≥ 3000px wide.

### 5.4 `ArtworkCard`

| Part | Spec |
|---|---|
| Tile | 4:5 box on `--color-tile`; the framed render in the default configuration, centered with ≥ 8% padding, never cropped |
| Label | At most one quiet text label above the title: "New" (30 days after publishing) or "Limited edition" (P3). No sale, percentage, countdown or "hot" badges |
| Title | `body`, at most two lines, with `lang` set when it differs from the page |
| Artist | `small`, `ink-2` |
| Price | "From EGP 950": the cheapest **framed** configuration, matching the framed image. Unframed-only works show the unframed price |
| Save | `IconButton` at the tile's top inline-end corner, labeled "Save {title}" |
| Hover (fine pointers only) | Crossfades to the room image when one exists (180ms opacity). No zoom or scale on hover |

- The whole card is one link: the title link is stretched over the tile. *Save* is a sibling button, not nested in the link.
- No quick-add: choosing a configuration happens on the product page.
- Images are lazy-loaded except the first row (`priority` for the first two cards on mobile, four on desktop).

### 5.5 Filters — `FilterBar` (desktop) · `FilterSheet` (mobile)

| Facet | Query key (02 › rule 5) | Control | Values |
|---|---|---|---|
| Feeling | `mood` | Chips, multi-select | 5 moods |
| Room | `room` | Chips, multi-select | 5 rooms |
| Style | `style` | Checkbox list | Style tags in curator order |
| Color | `color` | Swatch + name checkboxes | 8 color families |
| Size | `size` | Checkboxes A4 · A3 · A2 | Available sizes |
| Orientation | `orientation` | Portrait · Landscape | |
| Artist | `artist` | Searchable list | Published artists |
| Sort | `sort` | Menu: Curated · Newest · Price, low to high · Price, high to low | |

- **Desktop:** a row of facet buttons under the page header, each opening a popover; *All filters* opens a side drawer. Active filters appear as removable chips with *Clear all*. Changes apply immediately (`router.push`, `scroll: false`) and show a skeleton grid.
- **Mobile:** a *Filter and sort* button opens a full-height sheet with accordions (Feeling and Room open). The sticky footer has *Clear all* and **Show results (48)**, with the count live as options change. Changes apply on that button.
- **Counts:** faceted counts come from the server; zero-count options are hidden unless selected.
- **Facet landings:** on a landing such as `/shop/mood/calm`, the page's own facet shows as a chip. Removing it goes to `/shop` and keeps the other filters.
- **Accessibility:** popovers are disclosures (`aria-expanded`); a polite live region announces "48 artworks"; color options always show their names.
- **Few results:** under four results, a "You might also like" rail follows the grid.

### 5.6 Gallery wall parts (03 J2)

- **`GalleryWallCard`:**
  - The wall rendered to scale on a plain wall color above a sofa silhouette, so all cards compare honestly.
  - One page-level toggle, *Show styled photos*, switches every card to its photograph.
  - Text: wall name, room, "3 pieces · EGP 5,415", arrangement size.
  - Listing filters: `?room=living-room&pieces=3`.
- **Gallery wall page hero:** `RoomPreview` with the wall's reference scene, or `WallRenderer` on a wall color. Under it:
  - "Arrangement 150 × 63.4 cm";
  - "Needs a wall at least 190 cm wide" (`minWallWidth()` = arrangement width + 20 cm on each side, 04 › §6).
- **`WallSetOptions`:** *Frame for every piece* (swatches; shows *Mixed* when pieces differ) and *Mount for every piece*. The template re-flows the layout, and the render and price update together.
- **`WallPieceList`:** one row per piece:
  - thumbnail, title, size, frame and final size;
  - its price;
  - *Swap*;
  - per-piece size and frame changes (P1 S, only where the template keeps the layout valid).
- **`SwapSheet`:**
  - A bottom sheet (mobile) or dialog (desktop) with candidates of the same orientation and an available size, rendered in the piece's current configuration.
  - Ranked by palette and mood fit (`GET /api/walls/swap-candidates`, rule-based in P1, 06 › Recommendations).
  - Choosing one replaces the piece, closes the sheet and toasts "Swapped. Undo".
- **`WallPriceSummary`:**
  - subtotal, "Wall discount 5% −EGP 285", total;
  - "Delivery fee is calculated at checkout";
  - when the pieces need more than one parcel, "Arrives in 2 parcels" (03 J2 edge case).

### 5.7 `CartWallGroup`

```ts
interface CartWallGroupProps {
  group: {
    id: string;
    name: string;
    source: 'gallery_wall' | 'studio';
    snapshot: WallSnapshot;                       // frozen WallDesign (04 › §10)
    discount: { mode: 'tiered' | 'fixed'; bps: number; amountMinor: number };
  };
  lines: CartLine[];                              // quantity fixed at 1
  onRemovePiece(lineId: string): void;
  onRemoveGroup(): void;
  onEdit?(): void;                                // P2: opens the Studio with a copy
}
```

- **Anatomy:**
  - a header with the wall name and a ~160px `WallThumbnail`;
  - piece rows (thumbnail, title, "A3 · Oak frame · White mount", final size, price, remove);
  - group subtotal, wall discount line, group total;
  - *Edit wall* (P2) and *Remove wall*.
- **Removing:** removing a piece recalculates the discount and states the result in one line ("The wall discount changed to 5%." or "The wall discount no longer applies."). Removing the wall removes its lines, with an *Undo* toast instead of a confirmation dialog.
- **Nudge:** only for Studio groups, and only when true and close: "Add 1 more framed piece for 8% off." (04 › §9). Never for fixed-price sets.
- **Markup:** a `section` with a heading; the pieces are a list.

### 5.8 Checkout contact and `AddressForm` (Egypt)

The mobile number comes first: it is the customer's identity, and it is how tracking and the courier reach them (03 › Local realities).

| Field | Label (EN · AR) | `autocomplete` | Required | Rule |
|---|---|---|---|---|
| `mobile` | Mobile number · رقم الموبايل | `tel` | Yes | `type="tel"`, `inputmode="tel"`, `dir="ltr"`. Normalize digits as 06 §13 does (Arabic-Indic and Persian → 0–9); strip spaces, dashes, dots and brackets; a leading `00` becomes `+`. Then match `^(?:\+?20)?0?(1[0125]\d{8})$`: it accepts `+20`, `20`, `0` or no prefix. Store `+20` + the 10 captured digits. Typing, paste and autofill go through the same steps |
| `fullName` | Full name · الاسم بالكامل | `name` | Yes | 2–80 characters |
| `email` | Email · البريد الإلكتروني | `email` | Card and wallet only | Optional otherwise, labeled "(optional) — for order updates"; the payment receipt is sent there |
| `governorate` | Governorate · المحافظة | `address-level1` | Yes | Select of 27 (06); Cairo, Giza and Alexandria first, then by `compareText` in the page's language; a governorate the browser autofills ("محافظة القاهرة", "Cairo Governorate") is matched with `normalize()` (06 §13) and selected; sets the delivery zone and re-quotes delivery and payment options |
| `city` | City or district · المدينة أو الحي | `address-level2` | Yes | Disabled with "Choose a governorate first" until one is chosen; suggestions from the courier's list for that governorate, matched anywhere in the name with `normalize()` (06 §13) so «اسكندرية» finds «الإسكندرية»; free text allowed when nothing matches |
| `street` | Street · الشارع | `address-line1` | Yes | |
| `building` | Building · رقم العقار | `address-line2` | Yes | Number or name (villa, tower) |
| `floor` · `apartment` | Floor (optional) · الدور (اختياري) — Apartment (optional) · الشقة (اختياري) | — | No | Short fields side by side |
| `landmark` | Nearby landmark (optional) · علامة مميزة (اختياري) | — | No (encouraged) | Hint: "A place the courier can ask about, like a pharmacy or a school." · «مكان معروف يسأل عنه المندوب، مثل صيدلية أو مدرسة.» |
| `altMobile` | Another mobile (optional) · رقم موبايل آخر (اختياري) | `section-alt tel` | No | Same rule as `mobile`, in its own autofill section so the main number isn't copied into it. If it equals `mobile`: "Enter a different number, or leave this empty." |
| `notes` | Notes for the courier (optional) · ملاحظات للمندوب (اختياري) | — | No | ≤ 200 characters |

- **Order:** fields follow how addresses are given in Egypt: governorate → city → street → building, floor, apartment → landmark. No postal code.
- **Errors:**
  - On blur, check the format of a field that has input. An empty field isn't an error until submit.
  - On submit, check everything. An error summary at the top ("Fix 2 fields to continue.") takes focus and links to each field.
  - Once a field shows an error, re-check it on every change, so the message clears as soon as it's fixed.
  - *Place order* is never disabled for missing input. Failed fields get `aria-invalid="true"`; required fields carry `required`.
  - Every required field has its own message: `error.governorate` "Choose your governorate.", `error.city`, `error.street`, `error.building`, `error.email` (card and wallet), plus `checkout.errorSummary` with an ICU count. `error.mobile` reads "Enter an Egyptian mobile number, like {example}." with `{example}` from `formatPhone`.
- **Signed-in customers:** pick from the address book; new addresses can be saved (ACC-03).
- **Delivery estimate:** after the governorate is chosen, `DeliverySection` shows "Delivery to Cairo: EGP 120 · arrives 14–17 Dec". The dates are lead time plus zone days, counted on working days and holidays from `production-settings`. The fee is a placeholder until Q7.
- **Dependent fields:**
  - City suggestions wait for a governorate; until then the field reads "Choose a governorate first." Changing the governorate clears the city.
  - A new governorate re-quotes the delivery fee and dates and re-checks cash on delivery. If the chosen payment method is no longer offered, the choice clears and the method shows its reason.

### 5.9 `PaymentMethods`

`RadioCard`s, each with a name, one line, official marks only where the provider's brand guidelines allow (text otherwise) and, when disabled, the reason.

| Method | Label (EN · AR) | Phase | Shown when | On selection | After *Place order* |
|---|---|---|---|---|---|
| `card` | Card · بطاقة بنكية | P1 | Enabled on the Paymob account | Email becomes required; "Card payments are processed by Paymob. We never see your card number." | Paymob hosted checkout → `/checkout/payment/{number}` → confirmation |
| `wallet` | Mobile wallet · محفظة إلكترونية | P1 | Enabled on the Paymob account | Wallet number (prefilled with the mobile number); email required | The wallet provider's approval step → payment return |
| `instapay` | InstaPay · إنستاباي | P1 | Enabled in `checkout-settings` | "Transfer with InstaPay after placing your order, then upload a screenshot. We start making it once we verify the transfer." | Confirmation page shows the `InstaPayPanel`; the order is `pending` · `awaiting_transfer`, held for the window in `checkout-settings`; the uploaded receipt moves it to `awaiting_verification` |
| `cod` | Cash on delivery · الدفع عند الاستلام | P1 | Total ≤ COD cap, the zone offers COD and the phone isn't blocked (Q6, 06 › §12) | "Pay the courier in cash when your order arrives. We'll call or message you to confirm before we start making it." Any COD fee appears as a summary line | The order is `pending` · `awaiting_confirmation`; operations confirm (07) |
| `instalments` | Pay in instalments · التقسيط | P1 Could | Enabled on the Paymob account | Provider names from settings | Paymob flow |

- The wallet number is a `PhoneField` with the same rule, prefilled from the mobile number.
- The button label follows the method: **Pay · EGP 7,435** for card and wallet; **Place order · EGP 7,435** for cash on delivery and InstaPay.
- Disabled-method reasons: "Cash on delivery is available for orders up to EGP {cap}." · "Cash on delivery isn't available in {governorate} yet."
- **Failure:** a failed or cancelled payment returns to checkout with the order kept: "The payment didn't go through. Try again or choose another method." Switching methods or retrying posts to `POST /api/checkout/orders/{number}/payments` (08 §5), which reuses the same order number, so no duplicate is created (03 J1).
- **`InstaPayPanel`** (confirmation page):
  - amount, the InstaPay address with *Copy*, and the order number to write in the transfer note;
  - the deadline ("Transfer by 15 Dec, 18:00");
  - `ReceiptUpload` states "Image or PDF, up to 10 MB" before the picker and shows progress with *Cancel* and *Retry*; stored privately; plus an optional transaction reference field.
  - After upload: "Received. We'll confirm within {hours} working hours."
- **`PaymentReturn`:**
  - shows "Confirming your payment…" and polls for up to 60 seconds;
  - then routes to the confirmation (paid) or to checkout (failed);
  - if still pending: "Your bank hasn't confirmed yet. We'll update order #100245 as soon as it does."

### 5.10 `OrderTimeline` — confirmation, tracking, account

Customer-facing status labels map from the order statuses in 06. The timeline shows the happy path (*Placed → Confirmed → Being made → On its way → Delivered*) with dates, and fills from the inline-start edge, mirroring in Arabic.

| Status (`status` · `pendingStep`) | Label (EN · AR) | Next step shown |
|---|---|---|
| `pending` · `awaiting_payment` | Waiting for payment · بانتظار الدفع | Pay now (retry link) |
| `pending` · `awaiting_transfer` | Waiting for your transfer · بانتظار التحويل | InstaPay details, *Upload receipt*, and the hold's deadline |
| `pending` · `awaiting_verification` | Checking your transfer · نراجع تحويلك | "We'll message you once it's checked." |
| `pending` · `awaiting_confirmation` | To be confirmed · بانتظار التأكيد | "We'll call or message you on 010 1234 5678." |
| `confirmed` | Confirmed · تم التأكيد | Expected dispatch date |
| `in_production` | Being made · قيد التجهيز | Expected dispatch date |
| `ready_to_ship` | Ready to ship · جاهز للشحن | — |
| `shipped` | On its way · في الطريق إليك | Courier tracking link |
| `delivered` | Delivered · تم التسليم | Hanging map · Report damage within 48 hours (Q8) |
| `completed` | Delivered · تم التسليم | Hanging map (the claim window has closed) |
| `cancelled` | Cancelled · أُلغي الطلب | Reason and refund status |
| `returned` | Returned · مرتجع | Refund status |

### 5.11 `WhatsAppLink`

- Builds `https://wa.me/{number}?text={message}` from the number in `site-settings` and a localized template for the context:
  - artwork or wall: "Hello, I have a question about {title}: {url}";
  - order: "…about order {number}";
  - general.
- The prefilled text never includes the customer's name, phone or address.
- Opens in a new tab (`rel="noopener"`). Tracks `whatsapp_clicked { context }`.
- Placement (03): menu, product pages, checkout header, confirmation, tracking, help topics, contact.

## 6. Page compositions

### Home — Persuade

Blocks come from the `homepage` global, in this order:
1. **Hero:** the one bold thing. A straight-on photo of a styled room whose gallery wall is a live `RoomPreview`. The server HTML has every piece in its final place and visible; the entrance is a CSS animation that composes them into place on load — the page's single orchestrated moment, ≤ 800ms total, transform and opacity only, static with reduced motion — so a slow phone never shows an empty wall while JavaScript loads. Each piece links to its artwork.
2. **The spine**, numbered because it is a sequence: 1 Discover · 2 Create · 3 Collect, with the pillar promises from 01.
3. **Shop by feeling:** five `MoodTile`s.
4. **Featured collection** on the editorial surface.
5. **Gallery walls:** three walls with room, number of pieces and set price.
6. **Shop by room:** five `RoomTile`s.
7. **Artists.**
8. **Service facts**, only true ones: framed and ready to hang · delivery across Egypt · cash on delivery, card, wallet or InstaPay · the damage promise once Q8 confirms it.
9. **Journal** (P1 S).

```
Desktop ≥ 1024 (Arabic mirrors the columns; the photo itself never mirrors)
┌──────────────────────────────────────────────────────────────────────────┐
│ ART REFLECTION   Shop  Studio  Journal         Search  Saved  Account  Cart  عربي │
├────────────────────────────┬─────────────────────────────────────────────┤
│                            │                                             │
│  Your walls are a          │   styled living room, shot straight-on      │
│  reflection of you.        │        ┌───┐   ┌───┐   ┌───┐                │
│                            │        │   │   │   │   │   │  ← pieces       │
│  Framed art and ready-made │        └───┘   └───┘   └───┘    compose     │
│  gallery walls, delivered  │                                  on load    │
│  across Egypt, ready to    │    ▁▁▁▁▁▁▁▁▁▁▁▁ sofa ▁▁▁▁▁▁▁▁▁▁▁▁             │
│  hang.                     │                                             │
│                            │                                   (bleeds   │
│  [ Discover art ]          │                                 to the edge)│
│  Build your wall           │                                             │
├────────────────────────────┴─────────────────────────────────────────────┤
│  1 Discover              2 Create                 3 Collect              │
│  Find art that feels     Design your space        Own a piece with       │
│  like you                                         a story                │
└──────────────────────────────────────────────────────────────────────────┘

Mobile 390
┌──────────────────────────────┐
│ ☰   ART REFLECTION    ⌕   Cart │
├──────────────────────────────┤
│ [ room photo 4:5, pieces      │
│   compose on load ]           │
├──────────────────────────────┤
│ Your walls are a reflection   │
│ of you.                       │
│ Framed art and ready-made     │
│ gallery walls, delivered      │
│ across Egypt, ready to hang.  │
│ [ Discover art ]              │
│ Build your wall               │
└──────────────────────────────┘
```

- *Discover art* goes to `/shop`. *Build your wall* goes to `/gallery-walls` in P1 and to `/studio/wall` in P2.
- The Arabic headline is the brand line «فن يعكس شخصيتك، ومساحة تحكي حكايتك.»

### Shop and facet landings — Persuade

`FacetHero` (landings only) → `FilterBar` → `ArtworkGrid` → *Show more* ("Showing 24 of 132") → a rail of related moods or rooms. The header is solid; nothing is sticky in P1, to avoid stacked bars.

### Product page — Persuade with Operate controls

```
Desktop ≥ 1024
┌──────────────────────────────────────────────────────────────────────────┐
│ Shop / Calm / Morning Light                                              │
├──────────────────────────────────────────┬───────────────────────────────┤
│                                          │ Morning Light                 │
│                                          │ by Artist Name                │
│        [ FramedArtwork on ground,        │                               │
│          large, glazing on ]             │ Size    (A4) (A3•) (A2)       │
│                                          │         Print 29.7 × 42 cm    │
│                                          │ Frame: Oak   ● ● ●• ●  No frame│
│                                          │ Mount   ( None ) (White•) ( Cream ) │
│                                          │                               │
│                                          │ Final framed size 46 × 63.4 cm│
│   ( Framed )  ( In a room )  ( Details ) │ EGP 1,900                     │
│                                          │ Made to order · ships in      │
│                                          │ 3–5 working days              │
│                                          │ [ Add to cart ]    ♡ Save     │
│                                          │ Cash on delivery · Card ·     │
│                                          │ Wallet · InstaPay             │
│                                          │ Questions? WhatsApp           │
├──────────────────────────────────────────┴───────────────────────────────┤
│ The story (editorial surface) · The artist · Details · In gallery walls  │
│ · Pairs well with                                                        │
└──────────────────────────────────────────────────────────────────────────┘

Mobile 390
┌──────────────────────────────┐
│ ( Framed )( In a room )( Details ) │
│ [ swipeable media, 4:5 ]       │
│ ● ○ ○                          │
├──────────────────────────────┤
│ Morning Light                 │
│ by Artist Name · EGP 1,900    │
│ Size / Frame / Mount          │
│ Final framed size 46 × 63.4 cm│
│ [ Add to cart ]               │
│ Made to order · 3–5 working days │
├──────────────────────────────┤
│ EGP 1,900      [ Add to cart ] │ ← StickyBuyBar after scrolling
└──────────────────────────────┘
```

- On desktop, the media column takes 7/12 at the inline start; the details column (5/12) is sticky while the media scrolls.
- The configuration shown is A3 · Oak · White mount (06 §10, worked example). The price is a placeholder.

### Gallery wall page — Persuade

Hero (`RoomPreview` with the reference scene, with arrangement size and minimum wall width) → `WallSetOptions` → **Add the whole wall to cart** with `WallPriceSummary` → `WallPieceList` (with *Swap*) → *Customize in Studio* (P2) → hanging guide teaser → similar walls.

### Cart drawer and page — Operate

Wall groups first, then single pieces. `CartSummary` shows the subtotal, discounts and "Delivery fee is calculated at checkout", followed by **Checkout**. Promo codes are entered in the summary. On mobile the drawer is a full-height sheet.

### Checkout — Operate

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ART REFLECTION                                       WhatsApp    عربي    │
├────────────────────────────────────────────┬─────────────────────────────┤
│ 1 Contact                                  │ Order summary               │
│   Mobile number   [ 010 1234 5678      ]   │ Morning Light               │
│   Full name       [                    ]   │ A3 · Oak · White mount      │
│   Email (optional)[                    ]   │                 EGP 1,900   │
│                                            │ Living room trio · 3 pieces │
│ 2 Delivery                                 │                 EGP 5,700   │
│   Governorate [ Cairo ▾ ]  City [       ]  │ ─────────────────────────── │
│   Street [            ]  Building [    ]   │ Subtotal        EGP 7,600   │
│   Floor [  ]  Apartment [  ]               │ Wall discount 5%  −EGP 285  │
│   Nearby landmark [                   ]    │ Delivery          EGP 120   │
│   Delivery to Cairo: EGP 120 ·             │ Total           EGP 7,435   │
│   arrives 14–17 Dec                        │                             │
│                                            │ Promo code [       ] Apply  │
│ 3 Payment                                  │                             │
│   (•) Cash on delivery                     │                             │
│   ( ) Card   ( ) Mobile wallet             │                             │
│   ( ) InstaPay                             │                             │
│   [ Place order ]                          │                             │
└────────────────────────────────────────────┴─────────────────────────────┘
```

- On mobile, the summary collapses into a bar at the top: "Show order summary · EGP 7,435".
- If a price changed since the cart (D16), the banner above *Place order* shows the old and new totals and takes focus; the button then shows the new total, and pressing it again confirms.
- All numbers are placeholders built from the seed prices in 06.

### Confirmation and tracking — Operate

- **Confirmation:**
  - "Order #100245 is placed", then `OrderTimeline`;
  - method-specific next steps: COD confirmation note, `InstaPayPanel`, or the card receipt email;
  - the items, the delivery address, WhatsApp, and *Create an account to track orders* (optional).
- **Tracking:** `TrackForm` → `OrderTimeline` with the courier link once shipped.

## 7. States

| Surface | Loading | Empty | Error and edge cases |
|---|---|---|---|
| Shop grid | Skeleton cards matching the column count | "No artworks match these filters." + *Clear all* + mood tiles | Inline error with *Try again*; fewer than four results → related rail |
| Product page | Server-rendered; media LQIP; price skeleton only if the price table is missing | — | Unpublished artwork → 404 page with similar works; image error → neutral window |
| Room preview | Scene LQIP, art renders at once | No scene for this orientation → tab hidden | Scene fails → wall-color render; art larger than the scene's wall → note + other scenes |
| Gallery wall | Render skeleton | — | A piece unavailable → *Replace to continue* with candidates; add-to-cart blocked until resolved |
| Cart | Line skeletons on first open | "Your cart is empty." + *Discover art* | Optimistic updates roll back with a line-level error; price changes shown per line |
| Checkout | — | Empty cart → redirect to `/cart` | Field errors + summary; payment start failure → banner, form kept; price change → banner + re-confirm |
| Payment return | "Confirming your payment…" (≤ 60s) | — | Failed → checkout with message; pending → order number and what happens next |
| Confirmation | — | — | Receipt upload failure → retry; wrong type or > 10 MB → message with the limits |
| Track | — | — | Not found → check both fields; rate-limited → "Too many attempts. Try again in 10 minutes." |
| Search | Result skeletons | No results → suggestions, moods, "Try fewer words" | — |
| Saved | — | "Tap Save on any artwork to keep it here." | Sync conflict → merge (union) silently |

Toasts confirm small actions (Saved, Swapped, Removed + Undo). Errors that need action are inline, never toasts.

## 8. Copy

**Voice:** the buyer's words, plain verbs, sentence case. No hype, no exclamation marks, no greetings in headlines, no blame or apologies in errors (say what happened and how to fix it). Arabic is simple Modern Standard Arabic until Q2 decides the register. Every string goes through the copywriter (Q10).

**Arabic action labels:**
- Customer-facing actions use the imperative: أضف، احفظ، ادفع، اعرض، تتبّع.
- Standard dialog controls use the verbal noun: إلغاء، إغلاق، تم.

**Keys** follow `area.item`. Plurals use ICU.

| Key | English | Arabic |
|---|---|---|
| `nav.shop` · `nav.studio` · `nav.journal` | Shop · Studio · Journal | المتجر · الاستوديو · المجلة |
| `nav.saved` · `nav.account` · `nav.cart` | Saved · Account · Cart | المحفوظات · حسابي · السلة |
| `nav.whatsapp` | Message us on WhatsApp | راسلنا على واتساب |
| `shop.from` | From {price} | ابتداءً من {price} |
| `shop.showing` | Showing {shown} of {total} | عرض {shown} من {total} |
| `filters.open` | Filter and sort | التصفية والترتيب |
| `filters.show` | Show results ({count}) | اعرض النتائج ({count}) |
| `filters.clear` | Clear all | امسح الكل |
| `sort.curated` · `sort.newest` | Curated · Newest | اختيار المعرض · الأحدث |
| `sort.priceAsc` · `sort.priceDesc` | Price, low to high · Price, high to low | السعر من الأقل إلى الأعلى · السعر من الأعلى إلى الأقل |
| `search.placeholder` | Search art, artists or rooms | ابحث عن عمل فني أو فنان أو غرفة |
| `search.none` | No results for "<bdi>{q}</bdi>". Try fewer words, or browse by feeling. | لا توجد نتائج لـ«<bdi>{q}</bdi>». جرّب كلمات أقل، أو تصفّح حسب الإحساس. |
| `pdp.size` · `pdp.frame` · `pdp.mount` | Size · Frame · Mount | المقاس · الإطار · الباسبارتو |
| `pdp.printSize` | Print size {dims} | مقاس الطباعة {dims} |
| `pdp.frameNone` · `pdp.mountNone` | No frame · None | بدون إطار · بدون |
| `pdp.mountNeedsFrame` | A mount needs a frame. | يحتاج الباسبارتو إلى إطار. |
| `pdp.finalSize` | Final framed size {dims} | المقاس النهائي بالإطار {dims} |
| `pdp.leadTime` | plural on `{max}`, see below | plural on `{max}`, see below |
| `pdp.add` | Add to cart | أضف إلى السلة |
| `pdp.save` · `pdp.saved` | Save · Saved | احفظ · محفوظ |
| `pdp.tabs` | Framed · In a room · Details | بالإطار · في غرفة · التفاصيل |
| `pdp.sizeGuide` | Size guide | دليل المقاسات |
| `pdp.question` | Questions about this piece? Message us on WhatsApp. | لديك سؤال عن هذه القطعة؟ راسلنا على واتساب. |
| `pdp.priceChanged` | The price changed to {price}. | تغيّر السعر إلى {price}. |
| `room.honesty` | Shown at true scale. Colors vary by screen. | معروض بمقاسه الحقيقي. قد تختلف الألوان حسب الشاشة. |
| `wall.addAll` | Add the whole wall to cart | أضف الحائط كاملًا إلى السلة |
| `wall.arrangement` | Arrangement {dims} | مساحة التكوين {dims} |
| `wall.minWidth` | Needs a wall at least {width} wide | يحتاج إلى حائط بعرض {width} على الأقل |
| `wall.frameAll` · `wall.mountAll` | Frame for every piece · Mount for every piece | الإطار لكل القطع · الباسبارتو لكل القطع |
| `wall.swap` · `wall.swapped` | Swap · Swapped. | استبدل · تم الاستبدال. |
| `wall.discount` | Wall discount {percent} | خصم الحائط {percent} |
| `wall.discountGone` | The wall discount no longer applies. | لم يعد خصم الحائط ساريًا. |
| `cart.title` · `cart.empty` | Your cart · Your cart is empty. | سلتك · سلتك فارغة. |
| `cart.discover` | Discover art | اكتشف الفن |
| `cart.deliveryLater` | Delivery fee is calculated at checkout. | تُحسب رسوم التوصيل عند إتمام الطلب. |
| `cart.checkout` | Checkout | أكمل الطلب |
| `cart.removed` · `common.undo` | Removed. · Undo | تم الحذف. · تراجع |
| `checkout.sections` | Contact · Delivery · Payment | بيانات التواصل · التوصيل · الدفع |
| `checkout.mobileHint` | For delivery updates. The courier calls this number. | لتحديثات التوصيل. سيتصل المندوب بهذا الرقم. |
| `checkout.emailOptional` | Email (optional) — for order updates | البريد الإلكتروني (اختياري) — لتحديثات الطلب |
| `checkout.placeOrder` · `checkout.pay` | Place order · {amount} · Pay {amount} | أكّد الطلب · {amount} · ادفع {amount} |
| `checkout.cardNote` | Card payments are processed by Paymob. We never see your card number. | تتم معالجة مدفوعات البطاقات عبر Paymob، ولا نطّلع على رقم بطاقتك. |
| `checkout.codNote` | Pay the courier in cash when your order arrives. We'll call or message you to confirm before we start making it. | ادفع نقدًا للمندوب عند الاستلام. سنتصل بك أو نراسلك لتأكيد الطلب قبل أن نبدأ في تجهيزه. |
| `checkout.instapayNote` | Transfer with InstaPay after placing your order, then upload a screenshot. We start making it once we verify the transfer. | حوّل المبلغ عبر إنستاباي بعد تأكيد الطلب، ثم ارفع صورة التحويل. نبدأ التجهيز بعد التحقق منه. |
| `order.placed` | Order {number} is placed | تم استلام طلبك {number} |
| `order.codNext` | We'll call or message you on {phone} to confirm your order. | سنتصل بك أو نراسلك على {phone} لتأكيد طلبك. |
| `order.uploadReceipt` | Upload your InstaPay receipt | ارفع إيصال إنستاباي |
| `track.title` · `track.submit` | Track your order · Track order | تتبّع طلبك · تتبّع الطلب |
| `track.notFound` | We couldn't find an order with that number and mobile. Check both and try again. | لم نجد طلبًا بهذا الرقم ورقم الموبايل. راجعهما وحاول مرة أخرى. |
| `login.send` | Email me a sign-in link | أرسل لي رابط الدخول |
| `login.sent` | Check your email. The link works for 15 minutes. | تفقّد بريدك الإلكتروني. الرابط صالح لمدة 15 دقيقة. |
| `error.mobile` | Enter an Egyptian mobile number, like {example}. | أدخل رقم موبايل مصريًا، مثل {example}. |
| `error.fullName` | Enter your full name. | أدخل اسمك بالكامل. |
| `error.network` | We couldn't connect. Check your connection and try again. | تعذّر الاتصال. تحقّق من اتصالك وحاول مرة أخرى. |
| `error.payment` | The payment didn't go through. Try again or choose another method. | لم تكتمل عملية الدفع. حاول مرة أخرى أو اختر وسيلة أخرى. |
| `error.notFound` | This page isn't here. It may have moved. | هذه الصفحة غير موجودة. ربما نُقلت. |
| `error.server` | Something went wrong on our side. Try again in a moment. | حدث خطأ من جهتنا. حاول مرة أخرى بعد قليل. |

Configuration names come from data (localized fields) and are listed here for reference:
- Sizes: A4 · A3 · A2, the same in both languages.
- Frames: Black · أسود, White · أبيض, Oak · بلوط, Walnut · جوز, No frame · بدون إطار.
- Mounts: White · أبيض, Cream · كريمي.

A cart line reads "A3 · Oak frame · White mount" or «A3 · إطار بلوط · باسبارتو أبيض».

**Arabic plurals.** Every count uses all six forms. Plural branches select on the raw count but print a pre-formatted `{countText}`, never ICU's `#`, so digits stay Western everywhere (D07):

```
shop.count = {count, plural,
  zero {لا توجد أعمال}  one {عمل فني واحد}  two {عملان فنيان}
  few {{countText} أعمال فنية}  many {{countText} عملًا فنيًا}  other {{countText} عمل فني}}

pdp.leadTime = {max, plural,
  one {يُصنع حسب الطلب · يُشحن خلال يوم عمل واحد}
  two {يُصنع حسب الطلب · يُشحن خلال يومَي عمل}
  few {يُصنع حسب الطلب · يُشحن خلال {range} أيام عمل}
  other {يُصنع حسب الطلب · يُشحن خلال {range} يوم عمل}}
```

`{range}` comes from `formatRange(min, max)` ("3–5", or "5" when equal, from `src/lib/format`); `max` is never 0, and `many` reads like `other`. Draft Arabic for the copywriter.

## 9. Accessibility checklist (WCAG 2.2 AA)

- [ ] **Contrast:** text ≥ 4.5 : 1 (large text ≥ 3 : 1); control boundaries and focus ≥ 3 : 1. DS-01 tests assert the token pairs.
- [ ] **Page structure:** one `main`; labeled `nav`s (main, breadcrumb, footer); one `h1` per page; no skipped heading levels; `<title>` starts with the page ("Morning Light – ART Reflection"); the current nav link has `aria-current="page"`. After client-side navigation, focus moves to the new `h1`. Filter, sort and option changes keep focus where it was.
- [ ] **Keyboard:** every action is reachable with no traps. "Skip to content" comes first. The focus ring is a 2px accent `outline` with a 2px offset; on photos and dark walls a 2px white `box-shadow` fills the gap as the second tone, never a `box-shadow` alone, which forced-colors mode removes. Selected segments, swatches, radio cards and chips also change their border or show a mark, not only their fill.
- [ ] **Focus not obscured (2.4.11):** `scroll-padding-top` equals the header height, and `scroll-padding-bottom` equals the height of the sticky buy bar or sheet footer. Bottom bars add `env(safe-area-inset-bottom)`. Full-height sheets use `100dvh`, never `100vh`, so *Show results* stays above Safari's toolbar. On phones, the focused field and its error stay above the keyboard.
- [ ] **Content on hover or focus (1.4.13):** the mega menu and tooltips stay open while the pointer is over them, close with Esc without moving focus, and never hold information found nowhere else.
- [ ] **Consistent help (3.2.6):** WhatsApp and Help sit in the same place on every page of a layout: footer and menu drawer on site pages, header on checkout.
- [ ] **Target size:** ≥ 24px for everything (2.5.8); ≥ 44px for primary touch controls.
- [ ] **Dragging (2.5.7):** every drag has a keyboard or single-tap alternative: the Studio's list view and nudge pad, and the other alternatives of 04 §16 (furniture offset field, zoom buttons, arrow-key pan, focusable calibration handles); carousels have buttons.
- [ ] **Bottom sheets (2.5.7):** a visible close button, and the handle is a button that toggles half and full height.
- [ ] **Forms:**
  - visible labels, `autocomplete`, errors linked by `aria-describedby`, and an error summary that takes focus on submit;
  - entered details are reused instead of asked twice (3.3.7);
  - sign-in by magic link, with no puzzles (3.3.8).
- [ ] **Images:** alt text in both languages is required to publish (06). Frames, mounts and decoration are `aria-hidden`.
- [ ] **Language:** `lang` is set on `<html>` and on every inline phrase in the other language.
- [ ] **Live regions:** cart count, price changes (debounced), filter result counts, validation and wall-discount changes.
- [ ] **Dialogs and sheets:** labeled, `aria-modal`, focus trapped, Esc closes, focus returns to the trigger.
- [ ] **Motion:** `prefers-reduced-motion` turns off the home moment, crossfades and re-flow animation. Nothing autoplays or flashes.
- [ ] **Zoom:** reflow at 320 CSS px; text resizes to 200%; zoom and paste are never disabled.
- [ ] **Color is never the only signal:** swatches have names, statuses have text, and validation has icons and words.
- [ ] **Testing:** axe runs in Playwright on every page template in both locales (QA-03). Manual passes with NVDA (Windows, Chrome or Firefox), VoiceOver (iOS Safari) and TalkBack (Android Chrome) cover J1 and J2 in both languages, plus a keyboard-only pass and a Windows forced-colors pass on the product page and checkout.
