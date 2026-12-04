# 02 · Sitemap

Every customer page lives under a locale prefix: `/en/...` or `/ar/...` (D06). Routes below omit the prefix. Phase tags: **P1** (MVP), **P1 Should** (MVP if capacity allows), **P2**, **P3**.

## 1. Information architecture

```
ART Reflection (/en · /ar)
│
├── Home ............................................ /                                      P1
│
├── SHOP
│   ├── All art ..................................... /shop                                  P1
│   ├── New in ...................................... /shop/new                              P1 Should
│   ├── By feeling .................................. /shop/mood/{mood}                      P1
│   ├── By room ..................................... /shop/room/{room}                      P1
│   ├── By style .................................... /shop/style/{style}                    P1
│   ├── By color .................................... /shop/color/{color}                    P1
│   ├── Artwork (product page) ...................... /art/{slug}                            P1
│   ├── Collections ................................. /collections · /collections/{slug}     P1
│   ├── Gallery walls ............................... /gallery-walls · /gallery-walls/{slug} P1
│   ├── Artists ..................................... /artists · /artists/{slug}             P1
│   ├── Limited drops ............................... /drops · /drops/{slug}                 P3
│   └── Gifts and gift cards ........................ /gifts · /gift-cards                   P3
│
├── STUDIO
│   ├── Studio hub .................................. /studio                                P1 hub → P2 entry
│   ├── Wall Studio ................................. /studio/wall · /studio/wall/{id}       P2
│   ├── Shared wall ................................. /w/{shortId}                           P2
│   ├── Find your reflection ........................ /find-your-reflection                   P2
│   │   └── Results ................................. /find-your-reflection/results/{id}     P2
│   ├── Frame your photo ............................ /custom/photo                          P2
│   └── Custom artwork studio ....................... /custom · /custom/{type}               P3
│
├── JOURNAL
│   ├── Journal home ................................ /journal                               P1 Should
│   ├── Article ..................................... /journal/{slug}                        P1 Should
│   └── Real homes .................................. /real-homes                            P3
│
├── ABOUT
│   ├── Our story ................................... /about                                 P1
│   ├── For interior designers ...................... /trade                                 P3
│   └── Submit your art ............................. /submit-art                            P3
│
├── HELP & CARE
│   ├── Help hub .................................... /help                                  P1
│   ├── Help topics ................................. /help/{topic}                          P1
│   ├── Contact ..................................... /contact                               P1
│   └── Track your order ............................ /track                                 P1
│
├── ACCOUNT
│   ├── Sign in ..................................... /login · /login/verify                 P1 Should
│   ├── Overview, orders, addresses, profile ........ /account · /account/orders[/{number}]
│   │                                                 /account/addresses · /account/profile  P1 Should
│   └── My walls .................................... /account/walls                         P2
│
├── COMMERCE
│   ├── Search ...................................... /search?q=                             P1
│   ├── Saved (guest and signed in) ................. /saved                                 P1 Should
│   ├── Cart ........................................ /cart  (+ cart drawer on every page)   P1
│   ├── Checkout .................................... /checkout                              P1
│   ├── Payment return .............................. /checkout/payment/{number}             P1
│   └── Order confirmation .......................... /checkout/confirmation/{number}        P1
│
├── UTILITY
│   ├── Hanging map (print) ......................... /hanging-map/{token}                   P1 Should
│   ├── Artwork identity card ....................... /id/{code}                             P3
│   ├── Legal ....................................... /legal/{terms|privacy|cookies}         P1
│   └── Not found / error ........................... 404 · 500                              P1
│
└── ADMIN (staff, not localized) .................... /admin                                 P1
```

Help topics: `shipping-delivery`, `returns-damage`, `hanging-guide`, `frames-materials`, `size-guide`, `payments`, `faq`.

## 2. Navigation

### Header — desktop (≥ 1024 px)

```
LTR (/en)
[ART REFLECTION]   Shop   Studio   Journal                  Search   Saved   Account   Cart (2)   عربي

RTL (/ar) — the whole bar mirrors
عربي ← reads as "English" link   Cart (2)   Account   Saved   Search                  Journal   Studio   Shop   [ART REFLECTION]
```

- Three primary items only: **Shop · Studio · Journal** (المتجر · الاستوديو · المجلة).
- Over the home hero the header may be transparent if the image keeps text at AA contrast; it turns solid on scroll. Everywhere else it is solid.
- Cart opens the cart drawer; its count is announced in a polite live region.
- The language link names the other language in its own script ("عربي" on English pages, "English" on Arabic pages) and keeps the current path and query.

### Shop mega menu

| Column | Links (EN · AR) |
|---|---|
| Discover | All art · كل الأعمال — New in · وصل حديثًا — Collections · المجموعات — Gallery walls · حوائط جاهزة — Artists · الفنانون |
| By feeling | Calm · هادئ — Creative · مُلهِم — Warm · دافئ — Elegant · أنيق — Bold · جريء |
| By room | Living room · غرفة المعيشة — Bedroom · غرفة النوم — Home office · المكتب المنزلي — Dining room · غرفة الطعام — Hallway · الممر |
| By style | Top six styles in curator order — All styles (opens `/shop` with the style filter) |
| By color | Swatch row of the eight color families — Size guide · دليل المقاسات |
| Feature tile | The featured collection or gallery wall, set in the Navigation global |

Arabic labels follow the register decided in Q2 and are reviewed by the copywriter.

### Studio menu

- **P1:** Gallery walls · How room previews work · Frames and sizes guide.
- **P2:** Wall Studio (first) · Find your reflection · Frame your photo · Gallery walls.

### Mobile (< 1024 px)

- Header: `[menu] [logo] [search] [cart]`, mirrored in Arabic.
- The menu drawer opens from the inline-start edge: Shop (accordion with the mega-menu groups) · Studio · Journal · Saved · Account · Help & care · Track your order · WhatsApp · language switch.
- No bottom tab bar in P1; revisit with analytics.

### Footer

| Shop | Studio | Help & care | About |
|---|---|---|---|
| All art, Collections, Gallery walls, Artists, Gift cards (P3) | Wall Studio (P2), How room previews work, Frames and sizes | Shipping and delivery, Returns and damage, Hanging guide, Track your order, FAQ, Contact | Our story, Journal, For interior designers (P3), Submit your art (P3) |

Then: newsletter sign-up · WhatsApp and social links · accepted payment methods (text labels, or official marks where licensed) · language switch · legal links · © ART Reflection.

### Account menu

Overview · Orders · Saved · Addresses · Profile · My walls (P2) · Sign out.

## 3. Page inventory

Modes come from the studio UI/UX system: **Persuade** (design is the product), **Operate** (precision and known patterns), **Read** (typography first).

| Page | Route | Mode | Phase | Job | Primary action |
|---|---|---|---|---|---|
| Home | `/` | Persuade | P1 | Make the brand felt in five seconds; route to Discover and Create | Discover art (secondary: Build your wall) |
| All art | `/shop` | Persuade | P1 | Browse the curated catalog with filters | Open an artwork |
| Facet landing | `/shop/{mood\|room\|style\|color}/{value}` | Persuade | P1 | Indexable entry for one feeling, room, style or color, with an intro | Open an artwork |
| New in | `/shop/new` | Persuade | P1 Should | Latest additions | Open an artwork |
| Artwork | `/art/{slug}` | Persuade | P1 | Configure and buy one piece with confidence | Add to cart |
| Collections | `/collections` | Persuade | P1 | Browse points of view | Open a collection |
| Collection | `/collections/{slug}` | Persuade | P1 | Tell a story and sell its works | Open an artwork |
| Gallery walls | `/gallery-walls` | Persuade | P1 | Browse ready-made walls by room and number of pieces | Open a wall |
| Gallery wall | `/gallery-walls/{slug}` | Persuade | P1 | See the wall at scale, adjust it, buy it in one action | Add the whole wall to cart |
| Artists | `/artists` | Persuade | P1 | Meet the artists | Open an artist |
| Artist | `/artists/{slug}` | Read | P1 | Story and works of one artist | Open an artwork |
| Studio hub | `/studio` | Persuade | P1 → P2 | P1: entry to gallery walls, room previews and size help. P2: start the Wall Studio | P1: Shop gallery walls · P2: Start designing |
| Wall Studio | `/studio/wall`, `/studio/wall/{id}` | Operate | P2 | Compose a wall at real scale | Add the whole wall to cart |
| Shared wall | `/w/{shortId}` | Persuade | P2 | Show a design someone shared | Customize this wall · Add to cart |
| Find your reflection | `/find-your-reflection` | Operate | P2 | Five short questions to personal suggestions | See my results |
| Quiz results | `/find-your-reflection/results/{id}` | Persuade | P2 | Three wall suggestions with reasons | Add the whole wall to cart · Open in Studio |
| Frame your photo | `/custom/photo` | Operate | P2 | Upload, crop and frame a personal photo | Add to cart |
| Custom artwork studio | `/custom`, `/custom/{type}` | Operate | P3 | Coordinates, typography, portraits, memory sets | Add to cart |
| Limited drops | `/drops`, `/drops/{slug}` | Persuade | P3 | Numbered editions with identity cards | Buy · Join the list |
| Gifts | `/gifts`, `/gift-cards` | Persuade | P3 | Gift guide and gift cards | Buy a gift card |
| Journal | `/journal` | Read | P1 Should | Styling guides and artist stories | Read an article |
| Article | `/journal/{slug}` | Read | P1 Should | A story with shoppable art | Open an embedded artwork |
| Real homes | `/real-homes` | Persuade | P3 | Customer walls, shoppable | Shop this wall |
| Our story | `/about` | Read | P1 | Brand story, how we make, materials | Discover art |
| For interior designers | `/trade` | Persuade | P3 | Trade program | Apply |
| Submit your art | `/submit-art` | Operate | P3 | Artist applications | Submit |
| Help hub | `/help` | Read | P1 | Answers without contacting us | Open a topic |
| Help topic | `/help/{topic}` | Read | P1 | One topic in depth | Message us on WhatsApp (if unresolved) |
| Contact | `/contact` | Operate | P1 | WhatsApp, email, contact form | Message us on WhatsApp |
| Track your order | `/track` | Operate | P1 | Status by order number + phone | Track order |
| Search | `/search?q=` | Operate | P1 | Find by words in English or Arabic | Open a result |
| Saved | `/saved` | Operate | P1 Should | Pieces the visitor saved | Add to cart |
| Cart | `/cart` | Operate | P1 | Review pieces and walls | Checkout |
| Checkout | `/checkout` | Operate | P1 | Contact, delivery and payment on one page | Place order |
| Payment return | `/checkout/payment/{number}` | Operate | P1 | Resolve the gateway redirect | — (automatic) |
| Confirmation | `/checkout/confirmation/{number}` | Operate | P1 | Reassure; show next steps and payment instructions | Upload InstaPay receipt (InstaPay only) |
| Sign in | `/login`, `/login/verify` | Operate | P1 Should | Email magic link | Email me a sign-in link |
| Account | `/account/...` | Operate | P1 Should | Orders, addresses, profile | — |
| My walls | `/account/walls` | Operate | P2 | Saved designs | Open in Studio |
| Hanging map | `/hanging-map/{token}` | Operate | P1 Should | Printable nail positions for a wall | Print |
| Identity card | `/id/{code}` | Read | P3 | Edition certificate behind a QR code | — |
| Legal | `/legal/{terms\|privacy\|cookies}` | Read | P1 | Terms, privacy, cookies | — |
| 404 / 500 | — | Operate | P1 | Recover the visit | Search |
| Admin | `/admin` | Operate | P1 | Run the business | — |

## 4. URL and routing rules

1. `locale ∈ {en, ar}`; every customer page is prefixed.
   - `/` and any unprefixed customer path answer `307` to the same path and query under the negotiated locale: `NEXT_LOCALE` cookie → `Accept-Language` (`ar*` → `ar`) → the Q2 default (`en` until Q2 is answered). `/shop?sort=newest` → `/ar/shop?sort=newest`.
   - The redirect sends `Cache-Control: private, no-store` and `Vary: Cookie, Accept-Language`; it is the only response that depends on them.
   - A prefixed URL is served in its own language to everyone, bots included. Nothing switches language by cookie, IP or user agent once the locale is in the URL.
   - `NEXT_LOCALE` is written only by the language switch and lasts one year (set `maxAge`: recent next-intl versions default to a session cookie).
2. Slugs are lowercase ASCII kebab-case, shared by both locales, unique per type, and stable after publishing. Changing a published slug writes a `301` redirect automatically.
3. Reserved words can't be used as slugs: `new`, `mood`, `room`, `style`, `color`, `wall`, `photo`, `results`, `verify`.
4. The language switch keeps path and query: `/en/art/blue-vase?size=A3` ↔ `/ar/art/blue-vase?size=A3`.
5. Listing state lives in the query: `?mood=calm&room=bedroom&style=abstract&color=blue,green&size=A3&orientation=portrait&artist={slug}&sort=newest&page=2`. Multi-select values are comma-separated. Sort values: `curated` (default), `newest`, `price-asc`, `price-desc`.
6. Product configuration lives in the query: `?size=A3&frame=OAK&mount=WHITE`; `frame=none` for an unframed print; defaults are omitted.
7. No trailing slash; uppercase paths redirect to lowercase.
8. A 404 shows search and a curated rail. Unknown pages never redirect to home.

## 5. SEO indexability

| Indexable | Not indexable (`noindex`, excluded from sitemaps) |
|---|---|
| Home; `/shop`; single-facet landings `/shop/{facet}/{value}` with ≥ 6 published works; `/shop/new`; artworks; collections; gallery walls; artists; journal; about; Studio hub `/studio`; help; contact; legal | Filter combinations in the query; search; cart; checkout; account; saved; track; Studio editor `/studio/wall`; shared walls `/w/`; quiz results; hanging maps; a facet landing under 6 works |

- **Canonical and parameters.** Every indexable page has a self-referencing canonical. Query parameters are handled by type:
  - `page`: `?page=N` lists only page N's works, with real `<a href>` links to the pages around it; it is indexable and canonical to itself. `?page=1` redirects permanently to the bare route; a page past the end answers `404`.
  - `sort`: canonical to the same URL without `sort`; not `noindex`.
  - One mood, room, style or color value and no other filter (`/shop?mood=calm`): canonical to its landing (`/shop/mood/calm`), keeping `page`. `artist` alone: canonical to `/artists/{slug}`. Menus, chips and breadcrumbs link to the landing.
  - Any other filter combination: `noindex,follow` only, with no canonical to another URL, and out of the sitemaps.
  - Configuration parameters: canonical to the bare `/art/{slug}`.
- **hreflang** comes only from page metadata, built from the canonical URL, so it keeps `page` and drops other parameters. next-intl's `Link`-header alternates are off (`alternateLinks: false`). Every indexable page lists its `en` and `ar` alternates, plus `x-default` → the Q2 default locale (`/en/...` until Q2 is answered).
- **Titles and descriptions** come from the `seo` group, or from a per-template message pattern in the same locale, never from the other language. Title: the topic first, then ` · ART Reflection`, about 50–60 characters, unique per page and locale. Description: about 120–160 characters with a concrete fact (from-price, sizes, delivery). One `h1` per page.
- **Absolute URLs:** `metadataBase` is `NEXT_PUBLIC_SITE_URL`, so canonicals, hreflang, `og:url` and sitemaps name the production host, never a preview or `vercel.app` URL. Preview deployments stay behind Vercel Deployment Protection.
- **Social cards:** `og:title`, `og:description`, `og:url` (the canonical), `og:locale` (`ar_EG` or `en_US`) with `og:locale:alternate`, `og:image` 1200 × 630 under 1 MB, `twitter:card` `summary_large_image`. Generated OG images carry no text, only the framed piece or the wall: `next/og` doesn't lay out RTL text. Product and wall links are checked in a real WhatsApp chat in both languages.
- **Sitemaps:** `/sitemap.xml` is an index of per-locale sitemaps for artworks, collections, gallery walls, artists, journal, pages (including the P1 `/studio` hub) and facet landings. They list only canonical, indexable `200` URLs, with an accurate `lastmod` and image entries for artworks.
- **robots.txt** is generated by `app/robots.ts` from the routing config:
  - Private paths are disallowed per locale, never with a leading `*`: `/en/checkout` and `/ar/checkout`, and the same for `cart`, `account`, `search`, `studio/wall`, `hanging-map` and `track`. A wildcard such as `/*/cart` also blocks `/en/art/cartouche-in-blue`.
  - `/admin` and `/api/` are disallowed, with `Allow: /api/og/` so preview crawlers that honor robots.txt (X's does) can fetch card images.
  - Shared walls `/w/` stay crawlable and send `noindex` (meta tag and `X-Robots-Tag`): they are made for sharing, and a blocked URL can't show its `noindex`.
  - The file ends with `Sitemap: https://{domain}/sitemap.xml`.

## 6. System and API routes (not localized)

| Route | Purpose |
|---|---|
| `/admin` | Payload admin |
| `/api/...` | Payload REST/GraphQL and custom routes: `/api/cart/*`, `/api/checkout/*`, `/api/pricing/*`, `/api/walls/*`, `/api/og/*`, `/api/uploads/*`, `/api/cron/*`, `/api/health/*` |
| `/api/webhooks/paymob`, `/api/webhooks/courier` | Payment and shipping webhooks (signature-verified) |
| `/sitemap.xml`, `/robots.txt` | Search engines |

## 7. Where each page gets its content

| Page | Content source (see [06](06-data-model.md)) |
|---|---|
| Home | `homepage` global (ordered blocks referencing collections, gallery walls, artists, articles) |
| Header, footer, menus | `navigation` and `site-settings` globals |
| Shop and facet landings | `artworks` + `tags` (facet intro text and hero come from the tag) |
| Artwork | `artworks`, `artists`, `art-collections`, `room-scenes`, pricing collections |
| Collections | `art-collections` |
| Gallery walls | `gallery-walls` → `wall-designs`, `layout-templates` |
| Artists | `artists` |
| Journal | `articles` |
| About, help, legal, Studio hub | `pages` (block layouts) |
| Checkout | `checkout-settings` global, `shipping-zones` |
