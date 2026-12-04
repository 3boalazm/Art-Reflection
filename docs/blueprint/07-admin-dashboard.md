# 07 · Admin dashboard

The back office where ART Reflection is run: curating the catalog, confirming and verifying orders, making and shipping pieces, reconciling money and caring for customers. It is built on Payload's generated admin (collections, localized fields, access control, drafts and versions) plus custom views for the work that isn't CRUD: queues, the production board, reconciliation and the order support view.

**Mode: Operate.** Precision, density and known patterns ([01](01-vision-and-principles.md) › Mode map).

Built against the studio library's architecture, auth, observability and payments rules (`azm-be-architecture`, `azm-be-auth`, `azm-be-observability`, `azm-be-commerce-payments`).

## 1. Principles

1. **Queues before lists.** Staff start from "what needs me now" (COD to confirm, transfers to verify, jobs due today, parcels to hand over), not from a table of every order.
2. **Every action is a state transition.** Buttons appear only when the lifecycle allows them ([06 › §9](06-data-model.md)). Each action calls the owning service, writes an order event and shows its result in the timeline. Status fields are never edited directly.
3. **The admin never computes money or geometry.** Prices, totals, refunds, sizes and BOMs come from `src/lib`; the UI only displays them.
4. **Permissions, not role names, in code.** Roles map to named permissions in one matrix (§2). Payload access functions and custom routes check permissions. Default deny.
5. **Everything is traceable.** Order events, the audit log and request IDs answer "what happened, who did it, when" without digging through logs.
6. **Bilingual staff.** The admin UI language is per user: Arabic (RTL) or English. Custom views follow Payload's design language and support both directions.
7. **Destructive or high-value actions need more proof:**
   - re-authentication for refunds above the threshold, role changes and data erasure;
   - a typed confirmation for bulk cancellation;
   - Undo wherever an action is reversible.

## 2. Roles and permissions

People (03 › personas): Mariam (curator), Hany (operations), Dina (care). The owner and admin roles cover the founders.

| Permission | Owner | Admin | Curator | Operations | Support |
|---|---|---|---|---|---|
| `catalog.edit` · `catalog.publish` | ✓ | ✓ | ✓ | — | — |
| `walls.edit` · `walls.publish` · `scenes.calibrate` | ✓ | ✓ | ✓ | — | — |
| `content.edit` · `content.publish` | ✓ | ✓ | ✓ | — | — |
| `pricing.edit` · `promos.edit` · `shipping.edit` | ✓ | ✓ | — | — | — |
| `settings.edit` | ✓ | ✓ | — | — | — |
| `orders.view` | ✓ | ✓ | — | ✓ | ✓ |
| `orders.confirm` (COD confirmation, clear risk hold) | ✓ | ✓ | — | ✓ | ✓ |
| `payments.verify` (InstaPay) | ✓ | ✓ | — | ✓ | — |
| `orders.cancel` | ✓ | ✓ | — | ✓ | pending orders only |
| `refunds.request` | ✓ | ✓ | — | ✓ | ✓ |
| `refunds.approve` | ✓ | up to threshold | — | — | — |
| `production.update` · `shipping.create` | ✓ | ✓ | — | ✓ | — |
| `stock.receive` | ✓ | ✓ | — | ✓ | — |
| `stock.adjust` | ✓ | ✓ | — | approval above threshold | — |
| `claims.handle` | ✓ | ✓ | — | ✓ | ✓ |
| `customers.view` · `customers.contact` | ✓ | ✓ | — | ✓ | ✓ |
| `customers.erase` | ✓ | ✓ | — | — | — |
| `reports.view` | ✓ | ✓ | catalog | operations | — |
| `reports.finance` | ✓ | ✓ | — | — | — |
| `users.manage` · `audit.view` | ✓ | `audit.view` only | — | — | — |

- **Separation of duties:**
  - Whoever requests a refund above the threshold can't approve it.
  - Stock adjustments above the threshold need a second person.
  - Only the owner can grant the owner or admin role.
- **The matrix lives in code** (`src/lib/identity/permissions.ts`). The admin navigation and action buttons are generated from it, and tests assert it (a low-privilege user is refused by the server, not just the UI).
- **Staff sign-in:** Payload auth with lockout, 8-hour sessions and a required second factor. The mechanism is decided by an ADR in ADM-01 (08 › Auth).

## 3. Navigation

```
Today                         dashboard home (§4)
Orders                        queues and saved views, order support view (§5)
Production                    board, job sheets, capacity (§6)
Shipping                      ready to ship, shipments, failed attempts, returns (§7)
Money                         payments, refunds, settlements, COD remittances, reconciliation (§8)
Catalog                       artworks, artists, collections, tags, gallery walls, room scenes, layout templates (§9)
Pricing                       price matrix, tiers, wall rules, promo codes, shipping zones (§10)
Stock                         items, receive, adjust, movements, BOM viewer (§11)
Customers                     customers, phone records, claims, subscribers (§12)
Content                       homepage, navigation, pages, articles, media (§13)
Reports                       sales, walls, operations, royalties, exports (§14)
Settings                      site, checkout, production, pricing (§15)
Staff                         users, audit log
```

Each role sees only the sections its permissions open.

## 4. Today

| Area | Contents |
|---|---|
| Needs action | Counts that link to queues: COD to confirm · transfers to verify · held for risk · awaiting materials · due to dispatch today · overdue · failed delivery attempts · open claims |
| Today in numbers | Orders, revenue by payment method, walls sold (orders with 2+ framed pieces), average order value, COD confirmation rate. Real numbers only, each with yesterday for comparison; no sparklines |
| Alerts | Low stock · failed jobs · webhook signature failures · unmatched reconciliation items · licenses expiring within 30 days · cron heartbeat missing |
| Capacity | Jobs due per day for the next 7 days against `production-settings.dailyCapacity` |

## 5. Orders

### Queues and views

| View | Filter | Sorted by |
|---|---|---|
| COD to confirm | `pending` · `awaiting_confirmation` | Oldest first |
| Transfers to verify | `pending` · `awaiting_verification` | Oldest first |
| Waiting for transfer | `pending` · `awaiting_transfer` | Hold deadline |
| Held for risk | `risk.held = true` | Oldest first |
| To produce | `confirmed` · `in_production` | Promised dispatch date |
| To ship | `ready_to_ship` | Promised dispatch date |
| On the way | `shipped` | Last courier event |
| Delivered · Completed · Cancelled · Returned | by status | Most recent |

- **Search:** order number, name, phone (normalized, so Arabic-Indic digits work) and email.
- **Filters:** method, governorate, zone, wall orders only, date range, risk.
- **Columns:** number, placed, customer, governorate, items (thumbnail strip), total, method, payment status, status, promised dispatch.
- Phone numbers are masked in lists (`010•••••678`). They are shown in full on the order page to roles with `customers.contact`.
- **Bulk actions** (selected rows): print job sheets · create shipments · print labels and packing slips · export. Each shows a summary of what will happen before it runs.
- **Keyboard:** `J`/`K` next/previous, `Enter` opens, `/` focuses search.

### Order support view

One page answers every question about an order (`azm-be-observability` › Order and customer support tracing).

```
┌────────────────────────────────────────────────────────────────────────────────┐
│ #100245 · Pending — awaiting confirmation · Cash on delivery · Unpaid · Risk: — │
│ [ Confirm order ] [ No answer ] [ Cancel ]                       Copy courier address │
├───────────────────────────────────────────────┬────────────────────────────────┤
│ Items                                         │ Customer                        │
│ ▢ Morning Light · AR-0142-A3-OAK-MW · 46 × 63.4│ Nour · 010 1234 5678 · WhatsApp │
│ ▢ Living room trio (wall group) · 3 pieces    │ Nasr City, Cairo — landmark…    │
│   hanging map · wall discount 5%              │ Phone record: 2 orders, 0 refusals │
│ Totals  7,600 − 285 + 120 = EGP 7,435         │                                 │
├───────────────────────────────────────────────┤ Payments                        │
│ Timeline (events · messages · staff actions)  │ COD · unpaid                    │
│ 4 Dec 14:02  Placed (web, ar) · req_8f2c      │ Shipments — none yet            │
│ 4 Dec 14:05  Confirmation call: no answer (1/3)│ Production — not started        │
│ …                                             │ Notes  [ add ]                  │
└───────────────────────────────────────────────┴────────────────────────────────┘
```

| Panel | Shows |
|---|---|
| Header | Number, status with its pending step, method, payment status, risk flags and reasons. Only the actions the lifecycle allows, for the user's permissions |
| Items | `FramedArtwork` thumbnail, title, SKU, configuration, final size, quantity, price and discounts. Wall groups with `WallThumbnail` and the hanging map link |
| Totals | The order's stored breakdown (never recomputed in the browser) |
| Customer | Name, phone (with call and WhatsApp links), email, address formatted for the courier (with *Copy*), phone record (orders, refusals, COD block) |
| Payments | Every attempt: method, amount, provider references, status, raw payload (expandable), receipt viewer for InstaPay, refunds |
| Shipments | AWB, courier status, tracking events, COD amount, label reprint |
| Production | Jobs with status, assignee and QC results |
| Timeline | Order events, messages sent and staff actions from the audit log, merged by time, each with its request ID. Support can quote it to the customer |
| Notes | Staff notes (internal, never shown to customers) |

### Confirming cash-on-delivery orders (A3)

1. The queue shows the call script in the staff member's language:
   - confirm name, pieces, total, address and landmark;
   - mention the made-to-order lead time;
   - ask for the best delivery time.
2. Staff call, or send the confirmation template through a WhatsApp link (prefilled: order number, pieces, total).
3. They record the outcome:
   - **Confirmed** → `confirmed`; jobs are created.
   - **No answer** → attempt count; next attempt in 3 hours.
   - **Changed** → edit the address (audited); recompute delivery only if the zone changes, and tell the customer the new total.
   - **Cancelled by customer** → `cancelled` with a reason.
   - **Wrong number** → held. After 3 attempts over 48 hours, the expiry job cancels the order (06 › §9).

### Verifying InstaPay transfers

- The viewer shows side by side:
  - the receipt (signed URL);
  - expected amount, order number, customer name and the reference they typed;
  - the account's InstaPay address.
- Staff check the transfer in the bank app or statement, then choose **Verify** (→ `confirmed`, payment `paid`, `verifiedBy` recorded) or **Reject** with a reason chosen from a list ("amount differs", "transfer not found", "unreadable receipt"). Rejecting sends the order back to `awaiting_transfer` and the customer receives the reason.
- Target: verified within the working hours promised in `checkout-settings`. The queue shows time waiting.

### Cancelling and refunding

- **Cancel:** shows what happens: materials released, jobs cancelled, promo released, refund needed (yes/no). A reason is required.
- **Refund:**
  - Amount defaults to the refundable maximum (captured minus earlier refunds) and is validated by the refund service.
  - Method: the provider for card and wallet; InstaPay, wallet transfer, bank transfer or store credit for cash on delivery, with payout details entered into an encrypted field.
  - Approval follows the threshold rules (§2). The refund is processed by the provider API, or recorded with proof for manual methods.

## 6. Production

- **Board:** columns `queued · awaiting materials · printing · framing · QC · packed`, with swimlanes by promised dispatch date (overdue first).
- **Job card:** thumbnail, SKU, size, frame, mount, order number, a wall-group badge (pieces of one wall travel together), assignee. Cards move only to statuses the job lifecycle allows.
- **Job sheet** (A4 print, bilingual, with a QR code of the job ID for scanning at each station):
  - print size and orientation, master file link (signed), proof thumbnail;
  - board size, mount window (e.g. 289 × 412 mm) and visible borders (60.5 / 86 mm), frame code;
  - glazing and backing sizes;
  - hanger type and positions from `production-settings.hangers`;
  - parcel class;
  - BOM with SKUs;
  - QC checklist (06 › Production job).
- **Batching:** filter queued jobs by print size and paper to print in runs.
- **QC failure:** a reason (print defect, color, mount cut, frame damage, glazing scratch), then *Reprint* creates a new job linked by `reprintOf`. Materials consumed by the failed piece are recorded as `consume` movements with the QC reason.
- **Materials short:** the job sits in `awaiting materials` until stock is received; the order's promised date is recalculated and the customer is told if it moves.
- **Capacity:** jobs per day against capacity; dispatch promises use the first day with room.

## 7. Shipping

- **Ready to ship:**
  - Choose orders, and the system proposes parcels (`estimateParcels()`); staff can adjust.
  - **Create shipments** calls the courier through `ShippingProvider` with the address, parcels, COD amount and order number as reference.
  - Labels (AWB) and the packing slip print together.
- **Packing slip** (bilingual, in the order's language first):
  - items with SKUs and final sizes;
  - an insert checklist: hanging kit · printed hanging map for wall groups · care card · thank-you card;
  - "Damage? Report it within 48 hours from your order page" (once Q8 confirms the window).
- **Pickup:** schedule with the courier and mark the handover.
- **Tracking:** courier webhooks update shipment status, with polling as a fallback after 12 hours of silence. Shipment events update the order (`shipped`, `delivered`, `returned`).
- **Failed attempts:** a queue with the courier's reason. Staff contact the customer and reschedule through the courier, or let the parcel return.
- **Returned to origin:**
  - Inspect, then choose restock (undamaged frames back to stock) or write off.
  - The phone record's refusal count increases automatically.
  - Cash-on-delivery refusals cost money, and the reports show it.

## 8. Money

| View | Purpose |
|---|---|
| Payments | All attempts with filters by method, status and date. Raw provider payloads expandable |
| Refunds | Requested · approved · processing · failed, with proof for manual refunds |
| Provider settlements | Import Paymob's settlement report: upload → validate every row → preview with row errors → confirm → background job → result. Matches by transaction ID and amount; records fees and VAT on fees; reports payouts not yet seen in the bank |
| COD remittances | Import the courier's remittance report the same way. Matches by AWB and amount; records delivery, collection and return fees |
| Outstanding COD | Cash collected by the courier but not remitted, per courier, with age; overdue beyond the agreed cycle is highlighted |
| Reconciliation | Every unmatched or mismatched line from settlements and remittances, with actions: match manually (reason), mark as fee, open the order. Part of the product, not a spreadsheet (`azm-be-commerce-payments` › Reconciliation) |

Imports are idempotent by the report's own references: re-importing the same file changes nothing.

## 9. Catalog

### Artwork editor

- **Publish checklist** (sidebar, live): story in both languages · alt text in both languages · moods, rooms, style, color · rights and license date · print master meets the resolution for each size · default configuration valid · pricing tier. *Publish* stays disabled until every item passes. Each item links to its field.
- **Preview:**
  - the artwork in `FramedArtwork` at its default configuration;
  - a table of every available size with final framed sizes and prices for its tier;
  - a room preview in one scene.
- **Master:** uploaded directly to the private bucket (large files never pass through the app server, 08 §9 (Uploads)). The editor then shows pixels, resolution at each size and which sizes it can support.
- **Palette:** the extracted colors, with suggested color tags.
- **Drafts and versions:** Payload versions keep the history. A scheduled publish date is P1 Could.

### Bulk import (launch catalog, QA-07)

The flow:
1. Upload a CSV (UTF-8; Arabic columns supported) plus a folder of images through direct upload.
2. Validate every row: codes unique, slugs valid, tags known, images present, rights filled.
3. Preview with row-level errors.
4. Confirm; a background job runs it.
5. Get a result report.

Import is idempotent by artwork `code`: re-running updates rather than duplicates. Imported works arrive as drafts.

### Gallery walls (A2: curator journey)

1. Create a wall: name in both languages, room, template.
2. Pick pieces per slot from the catalog; the slot filter matches orientation and available sizes.
3. Set each piece's configuration. The layout engine positions everything and the curator can switch to free arrangement and adjust.
4. Preview in the reference scene (`RoomPreview`) and on a plain wall. The validation rules from 04 › §8 must pass.
5. Set the discount mode, styled photos and SEO, then publish. P2.1 adds editing inside the Studio (curator mode, 04 › §14).

### Room scenes: photography and calibration

**Photography requirements** (Q12):
- The camera faces the wall squarely at about the height of the wall's center, with a 35–50 mm equivalent lens and no wide-angle distortion.
- The wall is free where art will hang.
- Something of known width is in the shot (the sofa, a 1 m reference strip).
- Even daylight, no strong color cast; at least 3000 px wide.
- Our own styled shoots, labeled as such until customer photos exist (01).

**Calibration tool:**
1. Upload.
2. Click both ends of the reference and type its length → `pxPerMm`.
3. Click the anchor (bottom-center above the furniture, or eye-level center).
4. Enter the furniture type, label and width, and drag the furniture-top line.
5. Draw the free wall rectangle.
6. **Verify** by placing a test frame of known size and comparing it with the reference.

Saving records who calibrated it and when.

### Other catalog screens

- **Artists:** profile, works and royalty rate (payout details in a separate restricted screen).
- **Collections:** drag-to-order works.
- **Tags:** names, intros, heroes, synonyms per language; reserved slugs blocked.
- **Layout templates:** the ten seeds; curators edit names, defaults and preset slots, and preview them.

## 10. Pricing

- **Price matrix:** a grid of sizes × frame × mount showing base prices.
  - A side panel previews the rounded prices for each tier.
  - Saving requires a reason and is written to the audit log.
  - A "what changes" summary lists the cheapest framed price per artwork that will move ("From" prices on cards).
- **Tiers and wall rules:** with an impact preview (example walls before and after).
- **Promo codes:**
  - type, value, dates, limits and scope;
  - live redemptions count (atomic, 06 › §4);
  - pausing is immediate.
- **Shipping zones:** assign governorates. The editor refuses a governorate in two active zones or in none. Fees, the L surcharge, the free-over threshold and transit days.
- Every pricing change revalidates the cached price table (tag `pricing`, 08 › Caching).

## 11. Stock

- **Items:** on hand, reserved, free (on hand minus reserved), reorder point and supplier lead time. Rows at or below the reorder point are highlighted.
- **Receive:** a purchase receipt (supplier, reference, lines) writes `receive` movements in one transaction.
- **Adjust:** a reason is required (count correction, damage, loss); approval is needed above the threshold.
- **Movements:** the full ledger, filterable by item, type and reference. Corrections are new movements, never edits.
- **BOM viewer:** pick a configuration and see the SKUs and quantities it consumes (`bomFor`), with current free stock.
- **Low-stock alert:** a daily digest to operations. Items whose shortage extends lead times on the storefront are listed first.

## 12. Customers and care

- **Customers:** profile, orders, addresses, marketing consent, saved walls (P2). *Erase personal data* (owner and admin, with re-authentication) anonymizes the customer and their order snapshots while keeping financial records (08 › Privacy).
- **Phone records:** order count, refusals, COD block with reason. Clearing a block is audited.
- **Claims (A4: Dina):**
  - Queue `open → awaiting photos → reviewing → approved or rejected → resolved`.
  - The claim page shows the order, delivery date (window check), photos and courier events.
  - Resolution creates a reprint job, a refund request or a replacement part, and the customer is told the outcome.
- **Subscribers:** status and consent dates; export for the email tool respects unsubscribes.

## 13. Content

The homepage builder (blocks from 05 › Home), navigation and footer, pages (about, help topics, Studio hub, legal), articles with embedded artworks, and the media library (alt text in both languages required unless decorative).

Payload live preview shows drafts in both languages and both directions before publishing. Publishing revalidates the affected cache tags.

## 14. Reports

| Report | Contents | Permission |
|---|---|---|
| Sales | Orders, revenue, discounts and delivery by day, method and zone | `reports.finance` |
| Walls | **Walls completed** (the north star: delivered orders with 2+ framed pieces), share of wall orders, AOV with and without walls, top gallery walls | `reports.view` |
| Catalog | Top artworks, sizes and frames chosen, views to add-to-cart (from analytics) | `reports.view` |
| Operations | COD confirmation rate, return-to-origin rate, on-time dispatch, lead time, QC failure and damage rates | `reports.view` |
| Royalties | Per artist, from completed orders: pieces, revenue after allocated discounts, royalty due; export for payout (Q9) | `reports.finance` |
| Tax | Per Q13, once decided | `reports.finance` |

- Every figure drills down to its orders.
- Exports run as background jobs and produce XLSX or UTF-8 CSV with BOM, so Arabic opens correctly in Excel. They respect filters and permissions.
- Funnel and behavior analytics stay in PostHog; the admin links to them.

## 15. Settings

`site-settings`, `checkout-settings`, `production-settings` and `pricing-settings` (06 › §15). Each is edited in a form with field help.

Changes are audited, and the risky ones ask for confirmation: disabling a payment method, changing the COD cap, changing the working days.

## 16. Staff notifications

- **Email:** new orders waiting in a queue longer than 2 working hours; low stock digest; failed jobs; reconciliation mismatches; licenses expiring.
- **In-admin:** the *Today* alerts and counts.
- A team chat webhook (Slack, Telegram or a WhatsApp group via the P2 integration) is P1 Could.

## 17. Acceptance checklist

- [ ] Each role sees only its sections and actions; the server refuses a direct call without the permission (tested per permission).
- [ ] Every lifecycle action writes an order event with actor, reason and request ID; status fields can't be edited directly.
- [ ] A COD order goes from placed to confirmed through the queue, with attempts recorded; three failed attempts cancel it automatically.
- [ ] An InstaPay order can be verified or rejected with a reason, and the customer is informed.
- [ ] Job sheets print with correct geometry and BOM for every frame × mount × size combination (snapshot tests).
- [ ] Shipments are created through the courier adapter (fake in tests), with labels; webhooks move orders to shipped and delivered.
- [ ] Settlement and remittance imports are idempotent; unmatched lines appear in reconciliation.
- [ ] Refunds can't exceed the refundable amount, even with two staff acting at the same time (concurrency test).
- [ ] Stock reservation and consumption keep `reserved ≤ on hand`, and the ledger sums match the counters (reconciliation job).
- [ ] The artwork publish checklist blocks incomplete works; bulk import is idempotent by code.
- [ ] Room-scene calibration verifies against a test frame.
- [ ] Exports open correctly in Excel with Arabic text.
- [ ] The admin works in Arabic (RTL) and English.
