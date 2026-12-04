# 06 · Data model

Every entity, its fields and the constraints that keep invalid states out of the database, plus the pure functions that compute configurations and prices. Content and operations data live in PostgreSQL through Payload collections. Anything derived (dimensions, SKUs, prices, layouts) is computed by pure modules in `src/lib` and never edited by hand.

Built against the studio library's database and payments rules (`azm-be-database`, `azm-be-commerce-payments`). Their definitions of done are part of the stories in [09](09-mvp-backlog.md).

## 1. Conventions

| Topic | Rule |
|---|---|
| Storage | PostgreSQL 16 (Neon) through Payload's Postgres adapter. One collection per entity: plural kebab-case slugs (`frame-profiles`). Globals hold singletons |
| Internal IDs | Payload's default serial integers. Internal only: never in customer URLs |
| Public identifiers | Separate unique columns with their own format: slugs, order numbers (`#100245`), `publicId`/`shortId` (nanoid, no look-alike characters), access tokens (128-bit, stored hashed) |
| Time | `createdAt`/`updatedAt` on every collection (`timestamptz`, UTC). Calendar days (holidays, promised dispatch) use `date` |
| Money | `*Minor`: integer EGP piasters (100 = EGP 1), with `currency = 'EGP'` on orders, payments and refunds. Written only by the server's pricing and payment services (D04, D16) |
| Lengths and rates | `*Mm`: integer millimetres. `*Bps`: basis points (10000 = 100%) |
| Localized fields 🌐 | Payload localization with locales `en` and `ar` and **no fallback**: a missing translation stays missing instead of silently showing the other language. Both locales are required to publish |
| Codes | Reference data has stable uppercase ASCII codes (`OAK`, `A3`); taxonomy uses lowercase kebab slugs (`living-room`) |
| Lifecycle statuses | `text` plus a `CHECK` constraint, not Postgres enum types. Read-only in the admin; changed only by their service, which writes an event (§9). Payload `select` fields (enum types) only for small, stable sets such as orientation or tag type |
| Constraints Payload doesn't generate | `CHECK`, partial `UNIQUE`, `NULLS NOT DISTINCT`, trigram and expression indexes. Declared in the adapter's `afterSchemaInit` hook or in hand-written migrations (`src/migrations/`); each entity lists its own |
| Snapshots | Orders copy everything they sold (titles, SKU, geometry, prices, discounts, contact, address) and never read the live catalog afterwards |
| Deleting | Content is archived (`status`), never deleted. Orders, payments, refunds and ledgers are never deleted: they are cancelled, voided or reversed. Personal data is erased by anonymizing (08 › Privacy) |
| Access | Every collection declares Payload access control per role (07 › Roles). Customer-owned rows are reachable only through custom routes that check ownership (customer session or guest token). Payload's REST and GraphQL are closed to the public for every collection that holds personal or operational data |
| Transactions | Multi-row writes that must agree run in one transaction (Payload `req.transactionID`). A transaction is never held open across a call to Paymob, the courier or email |

## 2. Entity map

```mermaid
erDiagram
  ARTIST ||--o{ ARTWORK : creates
  ARTWORK }o--o{ TAG : "tagged with"
  ARTWORK }o--o{ ART_COLLECTION : "appears in"
  ARTWORK }o--|| PRICING_TIER : "priced by"
  ARTWORK ||--|| PRIVATE_FILE : "print master"
  PRICE_RULE }o--|| PRINT_SIZE : "size"
  PRICE_RULE }o--o| FRAME_PROFILE : "frame"
  PRICE_RULE }o--o| MOUNT_OPTION : "mount"
  GALLERY_WALL ||--|| WALL_DESIGN : "published as"
  GALLERY_WALL }o--o| ROOM_SCENE : "shown in"
  WALL_DESIGN }o--|| LAYOUT_TEMPLATE : "arranged by"
  CUSTOMER ||--o{ ADDRESS : keeps
  CUSTOMER ||--o{ WALL_DESIGN : saves
  CUSTOMER |o--o{ ORDER : places
  CART ||--o{ CART_LINE : holds
  ORDER ||--|{ ORDER_LINE : contains
  ORDER ||--|{ ORDER_EVENT : "logs"
  ORDER ||--o{ PAYMENT : "paid by"
  PAYMENT ||--o{ REFUND : "reversed by"
  ORDER ||--o{ SHIPMENT : "ships as"
  ORDER_LINE ||--o{ PRODUCTION_JOB : "made by"
  STOCK_ITEM ||--o{ STOCK_MOVEMENT : "ledger"
  PRODUCTION_JOB ||--o{ STOCK_MOVEMENT : "reserves and consumes"
  ORDER ||--o{ CLAIM : "may raise"
  SHIPMENT }o--o| COURIER_REMITTANCE : "settled in"
  PAYMENT }o--o| PROVIDER_SETTLEMENT : "settled in"
```

## 3. Catalog

Field notation: 🌐 localized · `rel → x` relationship · `rel[]` has-many · `money`, `mm`, `bps` as in §1.

### Artist — `artists`

| Field | Type | Rules |
|---|---|---|
| `name` | text 🌐 | Required. Names are localized because Arabic and Latin spellings differ |
| `slug` | text | Unique, ASCII, stable after publishing (02 › rule 2) |
| `shortLine` · `bio` | text 🌐 · richText 🌐 | One line for cards; the full story for the artist page |
| `portrait` | upload → `media` | Optional; a studio photo works too |
| `location` | text 🌐 | |
| `links` | array `{ label, url }` | |
| `royaltyBps` | bps | Default for this artist's works; an artwork may override it |
| `status` | select `draft · published · archived` | |

Payout details (bank or wallet) live in `artist-payouts`, readable only by owner and admin roles.

### Artwork — `artworks`

| Field | Type | Rules |
|---|---|---|
| `title` | text 🌐 | Required |
| `slug` | text | Unique ASCII; changing a published slug writes a 301 (02) |
| `code` | text | Unique 4 digits (`0142`), used in SKUs; never reused |
| `artist` | rel → `artists` | Required |
| `collections` | rel[] → `art-collections` | Maintained from the collection side; read-only here |
| `story` · `shortDescription` | richText 🌐 · text 🌐 | Story required to publish |
| `altText` | text 🌐 | Required to publish (05 › §9) |
| `moods` · `rooms` · `styles` · `colors` · `subjects` | rel[] → `tags` (filtered by type) | Publish needs ≥ 1 mood, room, style and color; at most 2 moods and 3 rooms |
| `orientation` | select `portrait · landscape` | ISO ratio only (D17) |
| `master` | rel → `private-files` | Print master. Publishing requires it to meet `minMasterPx` for every size in `availableSizes` |
| `display` · `roomImage` · `detailImages` | upload → `media` | `display` is the flat artwork (sRGB) that `FramedArtwork` renders |
| `palette` | json `{ hex, weight }[]` | 5 dominant colors, extracted in OKLab at upload. Used for swap ranking and color-tag suggestions |
| `availableSizes` | select[] `A4 · A3 · A2` | Proposed automatically from the master's pixels; staff may remove sizes, not add sizes the master can't support |
| `defaultConfig` | group `{ size, frame, mount }` | Must resolve (§10); it should match the photographed configuration |
| `pricingTier` | rel → `pricing-tiers` | Required |
| `fromPriceMinor` | money, generated | The cheapest active configuration's price, recomputed by a hook whenever this artwork, its `pricingTier` or a matching `price-rules` row changes, and revalidates the `pricing` cache tag (04 › §9). Used only to sort and show "From {price}" on cards; `resolveConfiguration()` stays the source of truth for an actual price |
| `rights` | group | `type`: `owned · licensed · commissioned · public_domain`; `licenseRef`, `licenseExpiresAt`, `territory`, `attribution` 🌐, `royaltyBps` override. A licensed work can't be published or stay published past `licenseExpiresAt` (a daily job archives it and alerts) |
| `curatorRank` | int | Order for the default "Curated" sort |
| `publishedAt` · `status` | datetime · select `draft · published · archived` | "New" label for 30 days after `publishedAt` (05 › §5.4) |
| `searchText` | text (generated by a hook) | §13 |
| `seo` | group `{ title 🌐, description 🌐, ogImage }` | |

- **Constraints:** `unique (slug)`, `unique (code)`, `check (code ~ '^[0-9]{4}$')`.
- **Indexes:** listing sorts end with `id` as a tiebreaker:
  - `(status, curator_rank, id)`;
  - `(status, published_at desc, id desc)`;
  - `(status, from_price_minor, id)` for price sort;
  - GIN `pg_trgm` on `search_text`;
  - tag join tables indexed on `(tags_id, parent_id)`.

### Tag — `tags`

| Field | Type | Rules |
|---|---|---|
| `type` | select `mood · room · style · color · subject` | |
| `slug` | text | `unique (type, slug)`; must not be a reserved word (02 › rule 3) |
| `name` · `intro` | text 🌐 · text 🌐 | `intro` is the one line on the facet landing page |
| `hero` | upload → `media` | Facet landing and tiles |
| `swatchHex` | text | Color tags only |
| `synonyms` | text[] 🌐 | Search only. Example seeds for `living-room`: salon, lounge · الصالة، الريسبشن، الليفنج. Include common Latin transliterations customers type on an English keyboard (`el sama`, `kahera`) alongside true translations |
| `seo` | group `{ title 🌐, description 🌐, ogImage }` | Facet landing page only |
| `order` · `status` | int · select | |

A tag gets a dedicated, indexed facet landing page only once it has at least 6 published artworks (02); below that it still filters listings but has no page of its own, and a request for it 404s.

### Art collection — `art-collections`

`title` 🌐 · `slug` · `pointOfView` 🌐 (one line) · `story` richText 🌐 · `cover` · `artworks` (ordered rel[]) · `featured` · `status` · `publishedAt` · `seo`.

### Media (public) — `media`

- An upload collection on the public R2 bucket. Fields: `alt` 🌐 (required unless `decorative`), `credit`, `width`, `height`, `dominantHex`, `lqip` (a 16px base64 placeholder).
- Upload-time renditions (Payload `imageSizes`, WebP): widths 320 · 480 · 640 · 960 · 1280 · 1920 · 2560, served through a custom `next/image` loader (08).
- Art images are converted to sRGB and never cropped: renditions keep the aspect ratio.

### Private files — `private-files`

Print masters, InstaPay receipts, claim photos, customer wall photos (P2) and customer photo uploads (P2). Stored in the private R2 bucket and served only through signed URLs that expire after 5 minutes.

| Field | Type | Rules |
|---|---|---|
| `kind` | select `master · receipt · claim_photo · wall_photo · custom_photo` | |
| `owner` | polymorphic rel (`orders`, `customers`, `artworks`) | Access follows the owner |
| `sha256` · `sizeBytes` · `mime` · `widthPx` · `heightPx` | | Validated server-side by type and size: receipts ≤ 10 MB, image or PDF |
| `retainUntil` | datetime | Null keeps the file. Wall photos: 30 days unless saved (04 › §13). A daily job deletes expired files |

## 4. Configuration and pricing reference data

### Print size — `print-sizes`

| `code` | Short × long edge (mm) | `mountedFrameSize` | `minMasterPx` (300 ppi) | Sellable |
|---|---|---|---|---|
| `A4` | 210 × 297 | `A3` | 2480 × 3508 | Yes |
| `A3` | 297 × 420 | `A2` | 3508 × 4961 | Yes |
| `A2` | 420 × 594 | `A1` | 4961 × 7016 | Yes |
| `A1` | 594 × 841 | — | — | No: only a frame size for mounted A2 prints in P1 |

Production may lower the target resolution for A2 (Q4) by editing `minMasterPx`.

### Frame profile — `frame-profiles`

| Field | Type | Seed (placeholder until Q4) |
|---|---|---|
| `code` · `skuCode` | text unique | `BLACK·BLK` · `WHITE·WHT` · `OAK·OAK` · `WALNUT·WAL` |
| `name` · `material` | text 🌐 | Black · أسود, White · أبيض, Oak · بلوط, Walnut · جوز |
| `faceWidthMm` | mm | 25 for all four |
| `rebateMm` | mm | 5 (the lip that covers the board's edge) |
| `depthMm` | mm | 30 |
| `swatchHex` · `textureImage` · `detailImages` | | 05 › Content colors |
| `active` · `order` | | |

The seeds give all four profiles the same geometry, so changing the frame never changes the final size. Real profiles may differ; every calculation reads these fields.

### Mount option — `mount-options`

`code` · `skuCode` (`WHITE·MW`, `CREAM·MC`) · `name` 🌐 · `hex` · `overlapMm` (4: the window is 4 mm smaller than the print on every side) · `active`.

### Pricing tier — `pricing-tiers`

`code` · `name` · `multiplierBps`. Seeds: `standard` 10000 · `signature` 12000 · `limited` 15000.

### Price rule (the matrix) — `price-rules`

| Field | Type | Rules |
|---|---|---|
| `sizeCode` | text | Must be a sellable size |
| `frameCode` | text, nullable | Null = unframed print |
| `mountCode` | text, nullable | Null = no mount |
| `basePriceMinor` | money | `check (base_price_minor > 0)` |
| `active` | bool | |

- **Constraints:** `unique nulls not distinct (size_code, frame_code, mount_code)` (PostgreSQL 15+; a plain unique key would let duplicate unframed rows in because NULLs differ). Also `check (mount_code is null or frame_code is not null)`.
- **Price formula:** `price = round_half_up(basePriceMinor × tier.multiplierBps / 10000, pricing-settings.roundingMinor)`, with rounding to EGP 10 by default.

### Wall bundle rule — `wall-bundle-rules`

`name` · `minFramedPieces` · `discountBps` · `active` · `startsAt` · `endsAt`. Partial unique index on `(min_framed_pieces) where active`. The best active rule whose minimum is met applies (04 › §9).

### Promo code — `promo-codes` and `promo-redemptions`

| Field | Rules |
|---|---|
| `code` | Unique on `upper(code)` |
| `type` | `percent · fixed · free_shipping`, with `valueBps` or `valueMinor` |
| `minSubtotalMinor` · `startsAt` · `endsAt` | Validity |
| `maxRedemptions` · `perPhoneLimit` · `redemptionsCount` | Redeemed atomically at order creation: `update … set redemptions_count = redemptions_count + 1 where id = $1 and (max_redemptions is null or redemptions_count < max_redemptions)`; zero rows means it is used up |
| `appliesTo` | `all` or specific collections or artworks |
| `combinableWithWallDiscount` | Default false: the code then applies only to lines outside discounted wall groups |
| `status` | `active · paused · expired` |

`promo-redemptions`: `promo`, `order`, `phoneE164`, with `unique (promo, order)`. Cancelling an order releases its redemption.

### Shipping zone — `shipping-zones`

| Field | Rules |
|---|---|
| `code` · `name` 🌐 | |
| `governorates` | Codes from §15; each governorate belongs to exactly one active zone (validated on save) |
| `feeMinor` | Flat fee per order |
| `largeItemSurchargeMinor` | Added once when any piece ships as parcel class L |
| `freeOverMinor` | Nullable free-delivery threshold, applied after discounts |
| `transitDays` | `{ min, max }`, counted on courier working days |
| `codAvailable` | Cash on delivery offered in this zone |

## 5. Walls, scenes and templates

### Layout template — `layout-templates`

`code` (unique) · `name` 🌐 · `generator` (`row · grid · column · salon · preset`) · `params` json (`align`, `rows`, `cols`, `targetAspect`) · `slots` (`{ slot, sizeCode, orientation, xMm, yMm }[]`: positions for `preset`, default sizes for the others) · `defaultGapMm` (60) · `pieceCount` `{ min, max }` · `bestFor` 🌐 · `active` · `order`. The seeds are the ten templates in [04 › Step 2](04-wall-studio.md).

### Wall design — `wall-designs`

One object for curated gallery walls, customer Studio designs and cart or order snapshots (D02). The design is a versioned JSON document validated by Zod (`WallDesignSchema`), because it is edited and saved as a whole. Fields that are queried are real columns.

| Field | Type | Rules |
|---|---|---|
| `kind` | select `gallery · studio` | |
| `publicId` | text | Unique nanoid(12); owner URLs `/studio/wall/{publicId}` |
| `owner` | rel → `customers`, nullable | Or `guestTokenHash` for guests (04 › §11); staff for `gallery` |
| `design` | json (`WallDesign`) | Below; migrated on load by `schemaVersion` |
| `version` | int, default 1 | Incremented by the server on every save. A save whose `If-Match` doesn't match the current `version` (04 › §11) is rejected: `409 DESIGN_CHANGED` |
| `artworks` | rel[] → `artworks` | Derived on save; powers "Appears in these walls" and unavailability checks |
| `shareShortId` · `sharedFrom` | text unique nullable · rel | Shared read-only copies live at `/w/{shareShortId}` (8 characters) |
| `includePhoto` | bool | Default false; a wall photo is never shared unless true |

```ts
type SizeCode = 'A4' | 'A3' | 'A2';
type FrameCode = 'BLACK' | 'WHITE' | 'OAK' | 'WALNUT';
type MountCode = 'WHITE' | 'CREAM';
type Config = { size: SizeCode; frame: FrameCode | null; mount: MountCode | null };
type Pt = { x: number; y: number };

interface WallDesign {
  schemaVersion: 1;
  title?: string;
  wall: {
    widthMm: number;
    heightMm: number;
    colorHex: string;
    eyeLevelMm: number;    // default 1450
    clearanceMm: number;   // default 200
    furniture?: { type: 'sofa' | 'bed' | 'desk' | 'sideboard' | 'console'; widthMm: number; heightMm: number; centerXMm: number };
    photo?: { fileId: number; calibration: Calibration };   // P2.1, private-files
  };
  layout: { template: string; gapMm: number; mode: 'template' | 'free' };
  items: WallItem[];       // ≤ 20 (04 › §8 MAX_PIECES)
}

interface WallItem {
  id: string;              // stable within the design (nanoid)
  artworkId: number;
  config: Config;
  xMm: number;             // top-left of the outer rect; wall origin top-left, y down (04 › §3)
  yMm: number;
  slot?: number;           // template slot, when the layout is template-driven
}

type Calibration = (
  | { method: 'a4'; cornersPx: [Pt, Pt, Pt, Pt]; homography: number[] }   // 3×3, row-major
  | { method: 'length'; fromPx: Pt; toPx: Pt; lengthMm: number }
) & { floorLineYPx?: number };
```

### Gallery wall — `gallery-walls`

`title` 🌐 · `slug` · `intro` 🌐 · `design` (rel → `wall-designs`, kind `gallery`) · `room` (rel → tag) · `pieceCount` (derived) · `referenceScene` (rel → `room-scenes`) · `styledPhotos` (media[]) · `discountMode` (`tiered · fixed`) · `fixedDiscountBps` · `status` · `publishedAt` · `featured` · `order` · `seo`.

A fixed discount applies only while the cart group still holds all of the set's pieces. Otherwise the tiered rules apply.

### Room scene — `room-scenes`

| Field | Type | Rules |
|---|---|---|
| `name` · `room` | text · rel → tag | |
| `image` | upload → `media` | ≥ 3000 px wide, straight-on (07 › Room scenes) |
| `naturalWidthPx` · `naturalHeightPx` | int | |
| `pxPerMm` | number | Scale at the wall plane, from a measured reference |
| `anchor` | `{ xPx, yPx, mode: 'bottom' \| 'center' }` | Bottom: the group's bottom-center above furniture. Center: the group's center at eye level |
| `furniture` | `{ type, label 🌐, widthMm, topYPx }` | Optional; drives the dimension note "Sofa 220 cm" |
| `clearanceMm` | mm | Shown, not computed |
| `freeWall` | `{ wMm, hMm }` | Largest arrangement the scene can show (05 › §5.3) |
| `wallColorHex` · `lightTint` | | `lightTint` `{ hex, opacityBps ≤ 1000 }` |
| `fits` | select `portrait · landscape · both` | |
| `calibratedBy` · `calibratedAt` · `active` · `order` | | |

## 6. Customers, carts, saved items

### Customer — `customers` (profile; sign-in by Better Auth, D18)

| Field | Type | Rules |
|---|---|---|
| `authUserId` | text | Unique; the Better Auth user this profile belongs to |
| `email` | text | Unique on `lower(email)` where not null; copied from the verified Better Auth user |
| `emailVerifiedAt` | datetime | Set by the first magic-link sign-in |
| `name` · `phoneE164` | text | The phone is a contact detail here, not a login |
| `locale` | select `en · ar` | Emails and messages use it |
| `marketing` | `{ email: bool, whatsapp: bool, consentedAt }` | Explicit opt-in only |
| `styleProfile` | json | P2 (quiz) |
| `anonymizedAt` | datetime | Erasure (08) |

- **Sign-in** is Better Auth with its magic-link plugin, so there are no passwords (08 › Auth):
  - Better Auth owns its tables (users, sessions, accounts, verification tokens) in the same PostgreSQL database, created by its own migrations;
  - magic-link tokens are single use, expire after 15 minutes and are stored hashed;
  - Payload does not authenticate customers. On first sign-in, a Better Auth hook creates the `customers` profile linked by `authUserId`, and server code reads the Better Auth session, then loads the profile.
- **Linking orders:** an order is linked to a customer only when they are signed in at checkout, or when the order's email matches their verified email (orders can be claimed after sign-in). Matching on phone alone would show one person's orders to another.

### Phone record — `phone-records` (fraud and abuse controls)

`phoneE164` (unique) · `ordersCount` · `codRefusals` · `lastRefusalAt` · `codBlocked` (set automatically after `checkout-settings.codBlockAfterRefusals` refusals; staff can clear it) · `notes`. Independent of accounts; used only for risk rules (§12).

### Address — `addresses`

`customer` · `label` · `fullName` · `phoneE164` · `altPhoneE164` · `governorateCode` (`check` against §15) · `city` · `street` · `building` · `floor` · `apartment` · `landmark` · `notes` · `isDefault`. A partial unique index `(customer) where is_default` allows one default address.

### Cart — `carts`

Server-side, keyed by a random token in an httpOnly, signed cookie (`ar_cart`) and merged into the customer's cart on sign-in. Lines store what was chosen, never what it costs: prices are read live and re-validated at checkout (D16).

| Field | Type | Rules |
|---|---|---|
| `tokenHash` | text | Unique |
| `customer` | rel, nullable | |
| `status` | select `active · converted · merged` | Set `converted` in the same transaction that creates the order; a converted cart is read-only |
| `order` | rel → `orders`, nullable | Set on conversion |
| `version` | int | Incremented on every change |
| `lines` | array `{ id, artwork, size, frame, mount, quantity, groupId?, quotedUnitMinor }` | Quantity 1–10. `check (group_id is null or quantity = 1)`. `quotedUnitMinor` is the last price shown, kept only to tell the customer what changed |
| `groups` | array `{ id, source: 'gallery_wall' \| 'studio', galleryWall?, name, design (WallDesign snapshot) }` | One per *Add the whole wall to cart* (04 › §10) |
| `promoCode` | text, nullable | Re-validated on every quote |
| `expiresAt` | datetime | 30 days after the last update; expired carts are purged daily |

Every cart mutation is one short transaction: lock the cart row (`select ... for update`), refuse a converted cart with `409 CART_CONVERTED`, apply the change, bump `version`, and return the whole cart with its quote and `version`.

### Saved items and subscribers

- `saved-items`: `customer`, `artwork`, with `unique (customer, artwork)`. Guests save locally and merge on sign-in (05).
- `subscribers`: `email` (unique on `lower`), `locale`, `source`, `status` (`pending · confirmed · unsubscribed`), `confirmTokenHash`, `consentAt`, `confirmedAt`, `unsubscribedAt`. Double opt-in.

## 7. Orders and money

Order, payment and shipment each have their own status. A cash-on-delivery order is `confirmed` while its payment is still `unpaid`.

### Order — `orders`

| Field | Type | Rules |
|---|---|---|
| `number` | int | Unique, from `order_number_seq` starting at 100001 (gaps are fine; order numbers are not legal invoice numbers). Displayed `#100245` |
| `accessTokenHash` | text | The confirmation and payment pages require the matching token (cookie set at checkout, or the link in the email). Without it they ask for the mobile number, as `/track` does. A sequential number alone never reveals an order |
| `cart` | rel → `carts`, nullable | Partial unique `(cart) where cart is not null`: a cart converts into exactly one order, even if the request that converts it races with itself |
| `idempotencyKey` · `idempotencyRequestHash` | text · text | `idempotencyKey` unique. Created once per checkout page view and reused for retries, so double clicks and retries create one order; `idempotencyRequestHash` (SHA-256 of the normalized body) catches a key reused with a different body, which is a `409 IDEMPOTENCY_KEY_REUSED`, not a replay |
| `status` | status | `pending · confirmed · in_production · ready_to_ship · shipped · delivered · completed · cancelled · returned` (§9) |
| `pendingStep` | status, nullable | `awaiting_payment · awaiting_transfer · awaiting_verification · awaiting_confirmation`; `check ((status = 'pending') = (pending_step is not null))` |
| `paymentMethod` | text | `card · wallet · instapay · cod · instalments` |
| `paymentStatus` | status | `unpaid · pending · paid · collected · partially_refunded · refunded · failed · expired`. Kept in step with `payments` by the payment service |
| `customer` | rel, nullable | §6 › linking |
| `contact` | json `{ name, phoneE164, email? }` | Snapshot |
| `shippingAddress` | json | Snapshot of every address field plus the governorate's name in both languages and its zone code |
| `locale` | text | For emails, messages and the packing slip |
| `subtotalMinor` | money | Before discounts |
| `wallDiscountMinor` · `promoDiscountMinor` | money | Allocated to lines (§11) |
| `shippingMinor` · `codFeeMinor` · `taxMinor` | money | `taxMinor` is informational when prices include VAT (Q13) |
| `totalMinor` | money | `check (total_minor = subtotal_minor - wall_discount_minor - promo_discount_minor + shipping_minor + cod_fee_minor + case when tax_mode = 'exclusive' then tax_minor else 0 end)`, and every amount `>= 0` |
| `taxMode` · `currency` | text | `inclusive · exclusive` (Q13) · `EGP` |
| `promo` · `promoCodeSnapshot` | rel · text | |
| `wallGroups` | array `{ id, name, source, galleryWall?, design, discountMode, discountBps, discountMinor }` | Snapshot from the cart; drives production and the hanging map |
| `risk` | json `{ score, reasons[], held }` | §12. A held order can't be confirmed until staff clear it |
| `promisedDispatchDate` | date | Set at confirmation from lead time and capacity |
| `placedAt` · `confirmedAt` · `deliveredAt` · `completedAt` · `cancelledAt` · `cancelReason` | | |
| `attribution` | json `{ source, medium, campaign, landing }` | First-touch UTM, for reports |
| `customerNote` · `staffNotes` | text | |

- **Indexes:**
  - `unique (number)` and `unique (idempotency_key)`;
  - a partial index `(pending_step, placed_at) where status = 'pending'` (operations queues);
  - `(status, promised_dispatch_date)`;
  - `(customer_id, placed_at desc)`;
  - a trigram index on a normalized `search_text` (number, name, phone) for the admin search.

### Order line — `order-lines` (snapshot)

| Field | Rules |
|---|---|
| `order` · `lineNo` | `unique (order_id, line_no)` |
| `artwork` | rel (artworks are archived, never deleted) |
| `titleSnapshot` · `artistSnapshot` | `{ en, ar }` |
| `sku` | `AR-0142-A3-OAK-MW` (§10) |
| `config` · `resolved` | Configuration and the full `ResolvedConfiguration` snapshot (geometry for production, packing and the hanging map) |
| `quantity` | `check (quantity between 1 and 10)` |
| `unitPriceMinor` · `wallDiscountMinor` · `promoDiscountMinor` · `lineTotalMinor` | `check (line_total_minor = unit_price_minor * quantity - wall_discount_minor - promo_discount_minor and line_total_minor >= 0)` |
| `wallGroupId` | Nullable; links to `orders.wallGroups[].id` |
| `royaltyBps` · `artist` | Snapshots for royalty reports |
| `parcelClass` · `leadDays` | Snapshots |

### Order event — `order-events` (append-only)

`order` · `type` (`status · payment · shipment · production · message · claim · note`) · `from` · `to` · `actor` `{ type: 'system' | 'staff' | 'customer' | 'provider', id? }` · `reason` · `payload` json · `createdAt`. Nobody can update or delete these rows (access control plus a database trigger). Index: `(order_id, created_at)`. This is the support timeline (07) and the audit trail.

### Payment — `payments` (one row per attempt)

| Field | Rules |
|---|---|
| `order` · `attemptNo` | `unique (order_id, attempt_no)` |
| `method` · `provider` | `card · wallet · instapay · cod · instalments` · `paymob · manual · courier` |
| `status` | `pending · paid · failed · expired · cancelled` for gateway and InstaPay attempts; `unpaid · collected · paid` for cash on delivery |
| `amountMinor` · `currency` | Must equal the order total when created |
| `idempotencyKey` | Unique; sent to the provider where supported |
| `providerOrderRef` · `providerTransactionId` | Partial unique `(provider, provider_transaction_id) where provider_transaction_id is not null` |
| `receipt` · `transferRef` | InstaPay: `private-files` rel and the customer's reference |
| `verifiedBy` · `verifiedAt` · `rejectedReason` | InstaPay manual verification |
| `collectedAt` · `remittance` | Cash on delivery: courier collected; then included in a `courier-remittances` row |
| `feeMinor` · `feeVatMinor` | From settlement reports |
| `lastPayload` | json; raw provider data for audit |

- A payment becomes `paid` only on a verified server-side confirmation: a signed webhook, or a server-side status query whose amount, currency and merchant reference match. The browser redirect is a hint, never proof (08 › Payments).
- The order's `paymentStatus` is derived from its rows by the payment service, inside the same transaction.

### Refund — `refunds`

| Field | Rules |
|---|---|
| `order` · `payment` | `payment` is null for cash-on-delivery refunds |
| `amountMinor` | `> 0`. The service locks the order row (`for update`) and rejects amounts above the captured total minus earlier refunds |
| `method` | `provider · instapay · wallet_transfer · bank_transfer · store_credit`. Cash-on-delivery orders need a non-provider method |
| `status` | `requested · approved · processing · succeeded · failed` |
| `reason` | `damage · cancellation · return · goodwill · price_adjustment` |
| `idempotencyKey` · `providerRefundId` | Unique; partial unique on `provider_refund_id` |
| `payoutDetails` | Encrypted at the application level; manual methods only |
| `requestedBy` · `approvedBy` · `processedAt` | Approval needs the admin role above a threshold (07) |

### Webhook event — `webhook-events`

`provider` (`paymob · courier`) · `eventId` (the provider's ID, or the SHA-256 of the body when there is none) · `type` · `signatureValid` · `status` (`received · processed · ignored · failed`) · `error` · `payload` · `receivedAt` · `processedAt`.
- `unique (provider, event_id)`: duplicate deliveries are acknowledged and ignored.
- Payloads are kept for 180 days.

### Reconciliation — `provider-settlements` · `courier-remittances`

| Collection | Header | Lines |
|---|---|---|
| `provider-settlements` | provider, period, source file, imported by and at, payout reference, bank date | `providerTransactionId`, `amountMinor`, `feeMinor`, `feeVatMinor`, matched `payment`, `matchStatus` (`matched · missing · extra · mismatch`) |
| `courier-remittances` | courier, remittance reference, period, file, total, received in bank on | AWB, `codAmountMinor`, `feesMinor` (delivery, collection, return), matched `shipment`, `matchStatus` |

Unmatched lines feed the reconciliation screen (07).

## 8. Fulfillment and stock

### Production job — `production-jobs`

| Field | Rules |
|---|---|
| `order` · `orderLine` · `quantity` | One job per order line (03 › A3); reprints are new jobs with `reprintOf` |
| `status` | `queued · awaiting_materials · printing · framing · qc · packed · qc_failed · cancelled` |
| `assignee` · `priority` · `dueDate` | `dueDate` = the order's promised dispatch date |
| `checklist` | json: print checked against proof, color, mount cut, corners, glazing clean, hanger fitted, label, packed |
| `qcFailReason` · `reprintOf` | |
| `materialsReserved` | bool; set when every BOM line is reserved |

Index: `(status, due_date)`.

### Stock — `stock-items` and `stock-movements`

The business keeps materials, not finished goods: every piece is made to order.

| SKU pattern | Example | What it is |
|---|---|---|
| `FRM-{frame}-{boardSize}` | `FRM-OAK-A2` | Ready-made frame for a board size |
| `MNT-{mount}-{boardSize}-{printSize}` | `MNT-MW-A2-A3` | Mount board with its window cut for the print |
| `GLZ-{boardSize}` · `BCK-{boardSize}` | `GLZ-A2` | Acrylic glazing (D09) · backing board |
| `HNG-{type}` | `HNG-DRING` | Hanging hardware kit |
| `PKG-{parcelClass}` | `PKG-M` | Box and corner protection |

`bomFor(resolved)` in `src/lib/production/bom.ts` returns the list for a configuration. If materials are bought differently (moulding by the metre, a partner lab), only this function and the SKU list change (Q3, Q4).

- **`stock-items`:** `sku` (unique), `name`, `unit`, `onHand`, `reserved`, `reorderPoint`, `supplier`, `leadTimeDays`, `costMinor`, `active`. `check (on_hand >= 0 and reserved >= 0 and reserved <= on_hand)`.
- **Reserving** at confirmation is one atomic statement per item: `update stock_items set reserved = reserved + $q where id = $id and on_hand - reserved >= $q`. If no row updates, the job becomes `awaiting_materials` and the lead time extends; the order is not refused, because everything is made to order. Consuming at *packed* decreases `on_hand` and `reserved` together.
- **`stock-movements` (append-only ledger):** `stockItem`, `type` (`receive · reserve · release · consume · adjust · return`), signed `quantity`, `reason`, `reference` (order, job or purchase), `actor`. It is written in the same transaction as the counter change.
- **Availability** for product pages and the Studio (`standard` or `extended` days) is computed from free stock (`on_hand − reserved`) for the configuration's BOM and cached for 5 minutes.

### Shipment — `shipments`

| Field | Rules |
|---|---|
| `order` · `provider` | Several shipments per order are allowed (split parcels, reships) |
| `status` | `not_created · created · picked_up · in_transit · out_for_delivery · delivered · failed_attempt · returned_to_origin · cancelled`; courier statuses map onto these (08) |
| `awb` · `trackingUrl` · `label` | Partial unique `(provider, awb) where awb is not null`; the label is a private file |
| `parcels` | array `{ parcelClass, orderLineIds[] }`, from `estimateParcels()` (§11) |
| `codAmountMinor` | 0 unless cash on delivery; equals the order total for COD |
| `attempts` · `lastEventAt` · `raw` | |

### Claim — `claims`

`order` · `lines` · `type` (`damage · wrong_item · quality · return`) · `status` (`open · awaiting_photos · reviewing · approved · rejected · resolved`) · `photos` (private files) · `reportedAt` (must be within `checkout-settings.claimWindowHours` of delivery: 48 placeholder, Q8) · `resolution` (`reprint · refund · partial_refund · replacement_part`) · `refund` · `reprintJob` · `handledBy` · `notes`.

### Hanging map tokens — `hanging-map-tokens`

`tokenHash` (unique) · `kind` (`order_group · design`) · `order` + `wallGroupId` or `wallDesign` · `createdAt`. Used by `/hanging-map/{token}` (04 › §12).

## 9. Lifecycles

Every change goes through one service per lifecycle (`src/lib/orders`, `src/lib/payments`, `src/lib/production`, `src/lib/shipping`). The service:
1. locks the row (`select ... for update`) and re-reads its statuses inside the transaction;
2. checks the allowed-transition map against what it just read. If another actor already made the same transition, it returns the current state and writes and queues nothing; any other illegal transition throws;
3. writes the row and an `order-events` row in the same transaction;
4. runs side effects (emails, stock, courier) after commit, through the jobs queue (08). Each job re-reads the order before acting.

The admin shows only the actions the map allows (07).

### Order

| From | To | Trigger | Guard | After commit |
|---|---|---|---|---|
| — | `pending` | Checkout places the order | Fresh quote; unused idempotency key; promo redeemed atomically | `pendingStep` from the method: card, wallet, instalments → `awaiting_payment`; InstaPay → `awaiting_transfer`; COD → `awaiting_confirmation`. "Order placed" email |
| `pending` · `awaiting_payment` | `confirmed` | Payment `paid` (verified webhook or status query) | Amount, currency and reference match; order not risk-held | Jobs created, materials reserved, dispatch date promised, email |
| `pending` · `awaiting_transfer` | `pending` · `awaiting_verification` | Customer uploads the receipt | Valid file | Appears in the verification queue |
| `pending` · `awaiting_verification` | `confirmed` | Staff verify the transfer | Operations role or above; amount matches | Payment `paid`; as above |
| `pending` · `awaiting_verification` | `pending` · `awaiting_transfer` | Staff reject the receipt | Reason required | Customer told why and what to do |
| `pending` · `awaiting_confirmation` | `confirmed` | Staff confirm by call or WhatsApp (P2: the customer taps a confirm link) | Risk cleared | As above; payment stays `unpaid` |
| `pending` | `cancelled` | Customer, staff or an expiry job | Before cancelling an unpaid card order, query the provider: a late success confirms it instead | Promo released, email |
| `confirmed` | `in_production` | First job starts printing | — | — |
| `in_production` | `ready_to_ship` | Every job is `packed` | — | Shipment created (operations, 07) |
| `ready_to_ship` | `shipped` | Shipment `picked_up` | — | Tracking message |
| `shipped` | `delivered` | Shipment `delivered` | — | COD payment `collected`; claim window opens |
| `shipped` | `returned` | Shipment `returned_to_origin` | — | Refusal recorded on the phone record; restock decision |
| `delivered` | `completed` | Daily job | Payment `paid`, claim window passed, no open claim | Royalties accrue |
| `delivered` | `returned` | Approved return received back | Claim approved | Refund |
| `confirmed` · `in_production` · `ready_to_ship` | `cancelled` | Staff, at the customer's request | Reason; refund if paid; production-cost policy (Q8) | Materials released, jobs cancelled, refund |

**Expiry jobs (defaults in `checkout-settings`):**
- Card or wallet attempts expire after 60 minutes; an order still unpaid after 24 hours is cancelled, after the provider check.
- An InstaPay order with no receipt after `instapay.holdHours` (24) is cancelled, with a reminder at half time.
- A COD order unreachable after 3 attempts over 48 hours is cancelled.

### Payment

```
gateway and InstaPay attempt:  pending → paid | failed | expired | cancelled
cash on delivery:              unpaid → collected (courier has the cash) → paid (remitted and matched)
order.paymentStatus:           unpaid → pending → paid → partially_refunded → refunded
                               pending → failed | expired → (new attempt) pending
                               cod: unpaid → collected → paid
```

### Production job and shipment

```
job:       queued → printing → framing → qc → packed
           queued → awaiting_materials → queued
           qc → qc_failed → (reprint job) · any → cancelled
shipment:  not_created → created → picked_up → in_transit → out_for_delivery → delivered
           out_for_delivery → failed_attempt → out_for_delivery | returned_to_origin
```

## 10. Configuration math — `src/lib/pricing/resolve.ts`

Pure, framework-free, exhaustively tested. Every surface that shows a size, a SKU or a price calls it: product page, cards, cart, Studio, checkout, production, packing and the hanging map.

```ts
type Rect = { w: number; h: number };   // millimetres

interface ResolvedConfiguration {
  sku: string;                          // AR-0142-A3-OAK-MW
  config: Config;
  orientation: 'portrait' | 'landscape';
  print: Rect;                          // the printed sheet
  board: Rect | null;                   // what the frame holds: the print, or the mount board
  sight: Rect;                          // visible inside the frame (the print when unframed)
  window: Rect;                         // visible artwork
  outer: Rect;                          // final framed size
  faceWidthMm: number;                  // 0 when unframed
  depthMm: number;                      // 0 when unframed
  mountBorder: { x: number; y: number } | null;   // visible mount on each side
  parcelClass: 'S' | 'M' | 'L';
}

function resolveConfiguration(artwork: ArtworkRef, config: Config, ref: ReferenceData):
  { ok: true; value: ResolvedConfiguration } |
  { ok: false; error: 'SIZE_NOT_AVAILABLE' | 'MOUNT_REQUIRES_FRAME' | 'FRAME_INACTIVE' | 'MOUNT_INACTIVE' | 'OVERSIZE' };
```

**Steps.** All rects are oriented by the artwork (landscape swaps width and height).
1. `print` = the size's edges.
2. `board` = the mounted frame size if there is a mount; the print if framed without a mount; none if unframed.
3. `sight` = `board − 2 × rebateMm` if framed; otherwise `print`.
4. `window` = `print − 2 × overlapMm` if mounted; `sight` if framed without a mount; `print` if unframed.
5. `outer` = `sight + 2 × faceWidthMm` if framed; otherwise `print`.
6. `mountBorder` = `(sight − window) / 2` on each axis.
7. `sku` = `AR-{code}-{size}-{frameSku ?? 'NF'}-{mountSku ?? 'NM'}`.
8. `parcelClass` from the largest outer edge: S ≤ 470 mm · M ≤ 650 mm · L ≤ 900 mm; larger is `OVERSIZE`.

**Worked example: artwork 0142, portrait, A3 + OAK + WHITE mount**

| Step | Result |
|---|---|
| Print | 297 × 420 |
| Board (A2 mount board) | 420 × 594 |
| Sight (rebate 5) | 410 × 584 |
| Window (overlap 4) | 289 × 412 |
| Outer (face 25) | **460 × 634 → "Final framed size 46 × 63.4 cm"** |
| Visible mount border | 60.5 mm at the sides, 86 mm top and bottom |
| SKU · parcel | `AR-0142-A3-OAK-MW` · M |
| Price (standard tier) | EGP 1,900 (seed) |

**Every size with the seed profiles** (portrait; landscape swaps the edges):

| Configuration | Board | Outer (mm) | Final size | Parcel |
|---|---|---|---|---|
| A4 unframed | — | 210 × 297 | 21 × 29.7 cm | S |
| A4 framed | 210 × 297 | 250 × 337 | 25 × 33.7 cm | S |
| A4 framed + mount | A3 | 337 × 460 | 33.7 × 46 cm | S |
| A3 unframed | — | 297 × 420 | 29.7 × 42 cm | S |
| A3 framed | 297 × 420 | 337 × 460 | 33.7 × 46 cm | S |
| A3 framed + mount | A2 | 460 × 634 | 46 × 63.4 cm | M |
| A2 unframed | — | 420 × 594 | 42 × 59.4 cm | M |
| A2 framed | 420 × 594 | 460 × 634 | 46 × 63.4 cm | M |
| A2 framed + mount | A1 | 634 × 881 | 63.4 × 88.1 cm | L |

## 11. Cart pricing — `src/lib/pricing/cart.ts`

`priceCart(input) → Quote` is pure and runs identically on the client (display) and the server (truth). The server recomputes it at add-to-cart, at every checkout render and inside the order transaction.

1. **Unit price** = rounded `basePrice × tier` (§4). Line subtotal = unit × quantity.
2. **Wall groups.** Count the group's framed pieces.
   - *Tiered:* the best active bundle rule whose `minFramedPieces` is met.
   - *Fixed:* the gallery wall's `fixedDiscountBps`, while the set is complete.

   Group discount = `round_half_up(groupSubtotal × bps / 10000, 100)` (whole pounds), allocated to the group's lines in proportion to their subtotals with the largest-remainder method, so allocations sum exactly.
3. **Promo code** on eligible lines (outside discounted groups unless combinable, matching `appliesTo`), allocated the same way. A free-delivery code zeroes the delivery fee instead.
4. **Delivery** = the zone's `feeMinor`, plus `largeItemSurchargeMinor` if any parcel is L, free above `freeOverMinor`. With no governorate yet it is `null` ("calculated at checkout").
5. **COD fee** when the method is cash on delivery.
6. **Tax** per `taxMode` (Q13): informational when inclusive, added when exclusive.
7. **Total** as in the `orders` check constraint.

The `Quote` also returns per-line and per-group breakdowns, `estimateParcels()` and messages: the reason a code doesn't apply, the active wall tier, and nudge eligibility (04 › §9).

`estimateParcels(lines)` packs pieces by parcel class: up to 3 S, 2 M or 1 L per parcel (placeholder until Q7).

**Worked example (seed prices, Cairo, cash on delivery):**

| | EGP |
|---|---|
| Morning Light, A3 · Oak · White mount | 1,900 |
| Living room trio, 3 × A3 · Oak · White mount | 5,700 |
| **Subtotal** | **7,600** |
| Wall discount 5% (3 framed pieces) | −285 |
| Delivery, Greater Cairo (no L parcels) | 120 |
| **Total** | **7,435** |

The trio is 3 × 460 mm + 2 × 60 mm gaps = 150 × 63.4 cm. It needs a wall at least 190 cm wide (04, 05). The four M pieces ship as 2 parcels.

**Tests:**
- Property-based: allocations sum to the discounts; no negative totals; the same input gives the same quote.
- Client and server agree.
- Tampering is impossible because the client never sends prices.

## 12. Risk rules (fraud and abuse)

Evaluated at order creation into `orders.risk`. Thresholds live in `checkout-settings`.

| Rule | Effect |
|---|---|
| Phone has `codBlocked` | Cash on delivery hidden; prepaid methods only |
| First order over a value threshold, or the phone's earlier refusals | `held`: confirmation call required before production |
| Phone number and address governorate inconsistent with earlier orders | Adds to the score |
| More than 5 payment attempts on one order, or many attempts from one IP or session | Further attempts blocked for 30 minutes (card testing) |
| COD above the OTP threshold, or after a refusal (P1 Could, needs an SMS or WhatsApp provider) | Phone verified by one-time code before placing |

Refusals (`returned_to_origin` on COD) increment `phone-records.codRefusals`.

## 13. Search — `src/lib/search`

`searchText` is maintained by a hook from the artwork's titles (both locales), artist names, tag names and synonyms (both locales) and code. Normalization (`normalize()`, shared with queries):
- lowercase; Latin accents removed (NFD, combining marks stripped);
- Arabic diacritics (U+064B–U+0652, U+0670) and tatweel (U+0640) removed;
- أ إ آ ٱ → ا · ى → ي · ة → ه · ؤ → و · ئ → ي;
- Arabic-Indic and Persian digits → 0–9;
- punctuation removed and whitespace collapsed;
- a leading `ال` is stripped for the prefix rank (the full form still matches); tag synonyms include common Latin-typed Arabic (`tablohat`, `barwaz`).

`normalize()` itself only folds Arabic and Latin script, never transliterates between them.

- **Query:** normalize, then rank by exact title match, then prefix, then `pg_trgm` similarity (`%` operator, GIN index). Only published artworks.
- **Articles:** full-text search (`tsvector` with the `english` and `arabic` configurations, GIN).
- A dedicated search engine waits until relevance tuning or facets outgrow PostgreSQL.

## 14. Recommendations in P1 (rule-based)

- **`swapCandidates(wall, slot)`:**
  - Filter: published works with the slot's orientation and an available size, not already in the wall, available materials.
  - Score: `0.6 × palette similarity` (weighted OKLab distance between palettes) `+ 0.4 × mood overlap` (Jaccard).
  - Return the top 12.
- **`pairsWellWith(artwork)`:** curator picks first, then the same collection, then the same score.
- P2's AI recommendations (08 › AI services) add to these; they never replace the availability filters (D13).

## 15. Globals and reference lists

| Global | Holds |
|---|---|
| `homepage` | Hero (scene, gallery wall, headline 🌐, line 🌐, actions) and the ordered blocks (05 › Home) |
| `navigation` | Mega menu columns, feature tile, Studio menu, footer columns |
| `site-settings` | Brand name, WhatsApp number (E.164), support email, social links, wall colors, default OG image, public analytics IDs, optional operational notice |
| `checkout-settings` | Enabled methods; COD cap, fee, excluded governorates, OTP threshold, `codBlockAfterRefusals` (2); InstaPay address, `holdHours` (24) and verification promise; `claimWindowHours` (48); attempt limits; risk thresholds; `taxMode` and rate (Q13); terms version |
| `production-settings` | Working days (Sunday–Thursday placeholder), holidays, standard lead time (3–5 working days), extension when materials are short (+5), daily capacity, hangers by board size (`sawtooth` with `dropMm`, or `d-rings` with `insetMm` and `dropMm`: 04 › §12), parcel packing rules |
| `pricing-settings` | `roundingMinor` (1000), discount rounding (100), default tier, currency |

**Governorates** (`src/lib/geo/governorates.ts`, ISO 3166-2:EG), with the placeholder zone for each:

| Zone (placeholder, Q7) | Governorates |
|---|---|
| Greater Cairo · القاهرة الكبرى | `EG-C` Cairo القاهرة · `EG-GZ` Giza الجيزة · `EG-KB` Qalyubia القليوبية |
| Alexandria & Delta · الإسكندرية والدلتا | `EG-ALX` Alexandria الإسكندرية · `EG-BH` Beheira البحيرة · `EG-DK` Dakahlia الدقهلية · `EG-DT` Damietta دمياط · `EG-GH` Gharbia الغربية · `EG-KFS` Kafr El Sheikh كفر الشيخ · `EG-MNF` Monufia المنوفية · `EG-SHR` Sharqia الشرقية |
| Canal & Sinai · القناة وسيناء | `EG-IS` Ismailia الإسماعيلية · `EG-PTS` Port Said بورسعيد · `EG-SUZ` Suez السويس · `EG-JS` South Sinai جنوب سيناء |
| Upper Egypt · الصعيد | `EG-FYM` Faiyum الفيوم · `EG-BNS` Beni Suef بني سويف · `EG-MN` Minya المنيا · `EG-AST` Asyut أسيوط · `EG-SHG` Sohag سوهاج · `EG-KN` Qena قنا · `EG-LX` Luxor الأقصر · `EG-ASN` Aswan أسوان |
| Remote · مناطق بعيدة | `EG-BA` Red Sea البحر الأحمر · `EG-MT` Matrouh مطروح · `EG-WAD` New Valley الوادي الجديد · `EG-SIN` North Sinai شمال سيناء |

## 16. Seeds (development placeholders)

Placeholders let the team build and test end to end. **Every number here must be replaced** by the answers to Q4 (materials), Q5 (prices), Q6 (payments) and Q7 (delivery) before launch (QA-08).

**Price matrix, standard tier (EGP).** Black and White share a price, as do Oak and Walnut, and both mount colors.

| Size | Unframed | Black / White | Black / White + mount | Oak / Walnut | Oak / Walnut + mount |
|---|---|---|---|---|---|
| A4 | 350 | 950 | 1,250 | 1,150 | 1,500 |
| A3 | 550 | 1,300 | 1,650 | 1,550 | 1,900 |
| A2 | 850 | 1,900 | 2,600 | 2,300 | 3,100 |

**Wall bundle rules:** 3+ framed pieces 5% · 5+ 8% · 7+ 10%.

**Shipping zones:**

| Zone | Fee | L surcharge | Transit | COD |
|---|---|---|---|---|
| Greater Cairo | 120 | 50 | 1–2 days | Yes |
| Alexandria & Delta | 150 | 75 | 2–3 days | Yes |
| Canal & Sinai | 150 | 75 | 2–4 days | Yes |
| Upper Egypt | 180 | 100 | 3–5 days | Yes |
| Remote | 250 | 150 | 4–7 days | No |

**Checkout:** COD cap EGP 10,000, no COD fee, InstaPay hold 24 hours, claim window 48 hours, risk hold for first orders over EGP 8,000.

**Taxonomy** (EN · AR; Arabic for the copywriter to confirm):
- **Moods:** calm هادئ · creative مُلهِم · warm دافئ · elegant أنيق · bold جريء.
- **Rooms:** living-room غرفة المعيشة · bedroom غرفة النوم · home-office المكتب المنزلي · dining-room غرفة الطعام · hallway الممر.
- **Styles:** abstract تجريدي · minimal-line خطوط بسيطة · botanical نباتي · photography تصوير فوتوغرافي · typography حروف وكلمات · architecture عمارة · vintage-classic كلاسيكي · egyptian-contemporary مصري معاصر.
- **Color families:** neutral محايد · black-white أبيض وأسود · earth ترابي · blue أزرق · green أخضر · pink وردي · warm-bright دافئ زاهٍ · multicolor متعدد الألوان.

**Layout templates:** the ten in 04 › Step 2. **Room scenes:** none are seeded. They are photographed and calibrated (Q12); development uses three placeholder scenes marked `dev only`.

## 17. Key queries and their indexes

| Query | Index |
|---|---|
| Listing: published artworks, curated order, tag filters | `artworks (status, curator_rank)`; tag joins on `(tags_id, parent_id)` |
| New in | `artworks (status, published_at desc)` |
| Search | GIN `pg_trgm (search_text)` |
| Operations queues | `orders (pending_step, placed_at) where status = 'pending'`; `orders (status, promised_dispatch_date)` |
| Customer order history | `orders (customer_id, placed_at desc)` |
| Order timeline | `order_events (order_id, created_at)` |
| Webhook dedupe · payment lookup | `unique (provider, event_id)` · `unique (provider, provider_transaction_id)` partial |
| Production board | `production_jobs (status, due_date)` |
| Shipment lookup | `unique (provider, awb)` partial |
| Low stock | `stock_items ((on_hand - reserved)) where active` |
| Audit by record | `audit_logs (entity_type, entity_id, created_at desc)` |

Every key page's top queries are inspected with `EXPLAIN (ANALYZE, BUFFERS)` before launch, and list pages keep a flat query count as rows grow (no N+1) (QA-04).

## 18. Staff, audit, content

- **`users`** (staff, Payload auth): `email`, `name`, `roles` (`owner · admin · curator · operations · support`, multiple allowed), `active`, `lastLoginAt`. Login lockout via Payload's `maxLoginAttempts` and `lockTime` (08 › Auth).
- **`audit-logs`** (append-only): `actor`, `action`, `entityType`, `entityId`, `changes` `{ before, after }`, `requestId`, `createdAt`. Written by hooks on prices, rules, promo codes, settings, users, orders, refunds and stock adjustments.
- **`articles`:** `title` 🌐, `slug`, `excerpt` 🌐, `cover`, `body` 🌐 (blocks, including embedded artworks), `author`, `tags`, `status`, `publishedAt`, `seo`.
- **`pages`:** `title` 🌐, `slug`, `type` (`about · help · studio-hub · legal`), `topic` (help topic slugs from 02), `layout` 🌐 (blocks), `seo`.

## 19. Later phases

| Phase | Entities |
|---|---|
| P2 | `quiz-results` (answers, profile, three suggested walls) · `custom-photo-orders` (upload, crop, resolution check, moderation) · `message-log` (WhatsApp templates sent, delivery status) · wall photos and calibration (in `wall-designs`) |
| P3 | `editions` and `identity-cards` (numbered drops, QR to `/id/{code}`) · `trade-accounts` · `gift-cards` (balance ledger) · `real-home-submissions` · `artist-applications` |
