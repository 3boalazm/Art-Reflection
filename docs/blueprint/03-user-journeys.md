# 03 · User journeys

The personas below are proto-personas: assumptions drawn from the vision. Validate them with 5–8 customer interviews before launch and with analytics after it.

## Personas

| | **Nour, 29 — new home** | **Omar, 36 — gift giver** | **Laila, 44 — collector at heart** | **Salma, 32 — interior designer** (P3) |
|---|---|---|---|---|
| Situation | First apartment in New Cairo; the living room is still bare | Housewarmings, weddings, a friend's new office, Mother's Day | Villa in Sheikh Zayed; adds pieces over years | Sources art for client projects |
| Wants | A finished, personal room without hiring a designer | A safe, meaningful choice that arrives on time | The artist, the story, paper and frame quality, editions | Quantities, trade prices, shareable selections, reliable lead times |
| Fears | Wrong size, clashing colors, poor quality, damage in delivery | Choosing wrong; prices visible in the box; late delivery | A mass-market feel; a poor print | Delays; inconsistent stock |
| Device and entry | Phone; Instagram and Pinterest | Phone; Google search and WhatsApp links | Desktop and phone; newsletter and Instagram | Desktop |
| Pays with | Wallet or card when the store feels trustworthy, otherwise cash on delivery | Card | Card | Bank transfer against an invoice |

**Internal:** Mariam — curator and content · Hany — operations and production · Dina — customer care.

## Local realities that shape every journey

- **Cash on delivery is expected.** Offer it, confirm COD orders before production, and cap risk with rules (maximum order value, excluded governorates) rather than hiding it.
- **WhatsApp is the support channel.** A WhatsApp link sits in the header menu, product pages, checkout, confirmation and tracking. Shared walls and wishlists travel by WhatsApp, so links must preview well.
- **The phone number is the identity.** Checkout starts with the mobile number; tracking works with order number + phone; email is optional except for card and wallet payments.
- **Addresses need landmarks.** Governorate → city → area → street → building → floor → apartment → landmark.
- **InstaPay is manual.** The customer transfers and uploads a screenshot; staff verify. The flow must make the wait clear.
- **Many decisions are shared.** People send options to a partner or family before buying; sharing is part of the purchase, not a social feature.

## Journey index

| ID | Journey | Persona | Phase | Key features |
|---|---|---|---|---|
| J1 | Buy one framed artwork | Nour | P1 | Discovery, configurator, room preview, cash on delivery |
| J2 | Buy a curated gallery wall | Nour, Omar | P1 | Gallery wall page, swap, wall discount, hanging map |
| J3 | Compose my own wall | Nour | P2 | Wall Studio, sharing |
| J4 | Find your reflection | Undecided visitors | P2 | Quiz, AI room analysis, results |
| J5 | See it in my room | Everyone | P1 → P3 | Room scenes → own wall photo → AR |
| J6 | Frame my own photo | Omar | P2 | Upload, resolution check, crop |
| J7 | Gift a reflection | Omar | P1 Could → P3 | Gift options, gift cards |
| J8 | After the purchase | Everyone | P1 | Tracking, delivery, hanging, damage claim, review |
| J9 | Trade order | Salma | P3 | Trade accounts, project boards, quotes |
| A1 | Publish an artwork | Mariam | P1 | Artwork editor, publish checklist |
| A2 | Build a gallery wall | Mariam | P1 | Gallery wall editor |
| A3 | Fulfil an order | Hany | P1 | Needs-action queue, production board, courier |
| A4 | Handle a damage claim | Dina | P1 | Claims |

---

## J1 · Buy one framed artwork (P1)

**Trigger:** an Instagram ad for *The Quiet Collection*. **Goal:** one piece above the sofa.

| # | Customer | System | Surface |
|---|---|---|---|
| 1 | Taps the ad | Opens the collection in the ad's language (from the link, else browser language) with the hero piece first | Collection |
| 2 | Filters: Room = Living room, Color = Neutrals | Grid updates in place, shows the result count, keeps the choice in the URL | Filter sheet |
| 3 | Opens *Morning Light* | Framed piece in its default configuration on gallery white, with the price for that configuration | Product page |
| 4 | Picks A2 and a black frame | Preview, final framed size ("Final framed size 46 × 63.4 cm") and price change together without reloading | Configurator |
| 5 | Taps *View in a room* | The piece hangs above a 220 cm sofa at true scale; scenes can be switched; configuration changes carry over | Room preview |
| 6 | Adds to cart | Cart drawer opens with the line and *Complete your wall*: pieces that pair by mood and palette, addable in the same frame | Cart drawer |
| 7 | Checks out as a guest | Mobile number first, then name and address with landmark; delivery fee and estimated delivery dates for that governorate appear before payment | Checkout |
| 8 | Chooses cash on delivery | States what happens next: a confirmation call or message before production, and any COD fee | Checkout |
| 9 | Places the order | Order number, a status timeline, payment-specific next steps and a WhatsApp link | Confirmation |
| 10 | Confirms on the call or message | Order moves to production; promised dispatch date is set | Operations (A3) |
| 11 | Receives a shipping message with a tracking link | Tracking timeline | Track |
| 12 | Opens the box | Framed piece, hanging kit and care card with a QR code to the hanging guide | Packaging |

**Watch for**

- *Size anxiety* → both sizes on every view, a size comparison, and the room preview.
- *Color trust* → color-managed previews, a detail crop of the print, honest lifestyle photos.
- *Price clarity* → the price follows the configuration; fees appear before the payment step.
- *Delivery anxiety* → a date range before checkout, a timeline after it.

**Edge cases**

- A configuration's materials are out of stock → it shows *Made to order — ships in N days* or is disabled with the reason.
- Card payment fails → the order stays open; the customer retries or switches to COD or InstaPay without creating a duplicate.
- COD isn't available for the governorate or order value → COD is hidden with a one-line reason.
- A price changed between cart and checkout → the change is shown and must be accepted before payment.

**Measure:** product page → add to cart · room preview usage · checkout completion by method · COD confirmation rate.

---

## J2 · Buy a curated gallery wall (P1)

**Trigger:** the *Create* section on the home page, or the Studio menu.

| # | Customer | System | Surface |
|---|---|---|---|
| 1 | Opens Gallery walls; filters Living room and 3 pieces | Walls rendered to scale over a sofa silhouette; a toggle shows the styled photo | Gallery walls |
| 2 | Opens *The Sunday Morning Set* | The wall at real scale; the arrangement's total size; the minimum wall width it needs; each piece with size, frame and final size; the set price with the wall discount | Gallery wall page |
| 3 | Swaps the middle piece | A sheet of alternatives with the same orientation and size, ranked by palette and mood fit | Swap sheet |
| 4 | Applies walnut to every frame | Render and price update together | Set options |
| 5 | Adds the whole wall to cart | One wall group in the cart: mini render, its pieces, the wall discount | Cart drawer |
| 6 | Checks out (as J1) | The confirmation email links to the hanging map | Checkout, confirmation |
| 7 | Opens the box | A printed hanging map: nail positions measured from one reference point | Packaging |

**Watch for:** "Will it fit my wall?" (show the arrangement size and the minimum wall width) · swaps must keep the layout intact · the default configuration must match the photographed one.

**Edge cases:** a piece becomes unavailable → *Replace to continue* with suggestions · removing a piece in the cart recalculates the wall discount and says so in one line · a set that ships as several parcels says so before checkout.

**Measure:** gallery wall page → cart · swaps per visit · AOV of wall orders vs single pieces.

---

## J3 · Compose my own wall in the Wall Studio (P2)

| # | Customer | System | Surface |
|---|---|---|---|
| 1 | Taps *Build your wall* | Three ways to start: from a room, from a gallery wall, or blank | Studio start |
| 2 | Picks Living room; sets the wall to 380 cm, a 210 cm sofa and a greige wall | The wall renders to scale | Wall panel |
| 3 | Picks *The Trio* | Three empty slots above the sofa at the right height and spacing | Layout panel |
| 4 | Fills the slots from *Recommended* | Each piece drops in framed and at scale | Art tray |
| 5 | Makes the middle piece A2 and all frames black | The layout re-flows evenly; the price dock updates | Inspector |
| 6 | Shares on WhatsApp with a partner | An unlisted link with a preview image | Share |
| 7 | The partner opens it on a phone | Read-only wall with *Customize this wall* and *Add the whole wall to cart* | Shared wall |
| 8 | Adds the whole wall and checks out | One wall group in the cart | Cart |

**Watch for:** blank-canvas paralysis (start from templates) · precision on small screens (tap to select, nudge buttons, sizes as choices rather than free resizing) · trust in scale (dimensions on selection, rulers).

**Edge cases:** the wall is too small for the layout → suggest a smaller layout or sizes · overlapping frames block *Add to cart* with a fix hint · leaving the page → the draft is autosaved.

**Measure:** Studio adoption · completion · share rate · Studio → cart.

---

## J4 · Find your reflection (P2)

| # | Customer | System | Surface |
|---|---|---|---|
| 1 | Taps *Not sure where to start?* | Five short steps with a visible progress indicator | Quiz |
| 2 | *What should your space feel like?* → Calm & peaceful | — | Step 1 |
| 3 | Room → Bedroom | — | Step 2 |
| 4 | Colors in the room: picks two swatches, or uploads a room photo (optional, with consent) | With a photo, the palette appears instantly (extracted in the browser); the server's analysis then refines room type and style | Step 3 |
| 5 | Wall: above the bed, 160–180 cm; 3 pieces | — | Step 4 |
| 6 | Budget band | — | Step 5 |
| 7 | Sees three suggestions, e.g. *The Quiet Collection — 3 pieces · Bedroom*, each rendered on the customer's wall color with a one-line reason | Built only from published, available pieces (D13) | Results |
| 8 | Opens one in the Studio or adds the whole wall | — | Studio / cart |
| 9 | Saves the style profile | Personalizes home rails and the Studio's *Recommended* tray | Account |

**Design note:** step 1 offers five options — the brand's five moods — which is above the studio's guideline of four options per decision. It's acceptable because the options are visual and mutually exclusive; confirm in a usability test.

**Edge cases:** no photo, or the analysis fails or times out → results come from the answers alone · few pieces fit the budget → widen the range and say so.

**Measure:** start → finish · results → cart · AOV of quiz buyers.

---

## J5 · See it in my room (P1 → P3)

| Stage | Customer | What we render |
|---|---|---|
| **P1 — room scenes** | Product page → *View in a room* → Living room, Bedroom, Office… | The configured piece at true scale in a calibrated photo; size and frame changes update live; downloadable image (Could) |
| **P2 — my wall** | *Try it on my wall* → takes or uploads a photo → marks the corners of an A4 sheet taped to the wall, or a measured length | The piece — or a whole wall design — on the photo, at scale and in perspective; save to account; add to cart |
| **P3 — AR** | *View in AR* on supported phones | The framed piece placed on the real wall through the camera |

---

## J6 · Frame my own photo (P2)

| # | Customer | System |
|---|---|---|
| 1 | Uploads a photo from the phone | Checks pixels against each size: "Sharp at A3 · too small for A2" |
| 2 | Crops to the ratio of the chosen size; switches orientation | Crop guides; face-safe margin hint |
| 3 | Chooses frame and mount | Live preview and price |
| 4 | Adds to cart | Original stored privately; production receives the print-ready crop |

**Edge cases:** resolution too low → sizes below the print threshold are disabled with the reason · images that may infringe rights or break the content policy → terms checkbox at upload; staff moderation before production · abandoned uploads are deleted after 30 days.

---

## J7 · Gift a reflection (P1 Could → P3)

- **P1 (Could):** at checkout, *This is a gift* → message card text, gift wrap, hide prices on the packing slip, recipient's name and phone for delivery.
- **P3:** gift guide, digital gift cards sent by email or WhatsApp, scheduled delivery, gifting a whole wall.

---

## J8 · After the purchase (P1)

| # | Moment | What happens |
|---|---|---|
| 1 | Order placed | Confirmation page and email (WhatsApp in P2), with payment-specific next steps |
| 2 | Status changes | Confirmed → in production → shipped (tracking link) → delivered |
| 3 | Delivery | COD paid to the courier; box contains hanging kit, hanging map for walls, care card |
| 4 | Damage | Within 48 hours of delivery: report from the tracking page or account with photos → replacement or refund per policy (Q8) |
| 5 | After a week | Review request (P1 Could, P2) · invitation to share in Real homes (P3) |

**Edge cases:** COD customer unreachable → two attempts within 24 hours, then cancellation with a message · refused at the door → marked returned; intact frames go back to stock.

---

## J9 · Trade order (P3)

Apply → verified by staff → trade pricing unlocked → project boards (one wall design per room) → share with the client → request a quote or place a bulk order → invoice and scheduled delivery.

---

## A1 · Publish an artwork (P1) — Mariam

1. Uploads the master file (private) and a preview; the system checks pixels and ratio and limits the sizes that can be offered.
2. Enters title, story, medium and year in English and Arabic; picks the artist.
3. Selects moods, rooms, styles and subjects; checks the auto-extracted palette and color families.
4. Sets available sizes, pricing tier and the default configuration.
5. Fills rights: source, license reference, royalty.
6. Previews the piece framed and in a room scene.
7. Publishes. The publish checklist must pass; the storefront updates within a minute.

*P2:* AI suggests tags, alt text and a story draft; Mariam accepts or edits each field.

## A2 · Build a gallery wall (P1) — Mariam

1. New gallery wall → picks a layout template and spacing.
2. Adds pieces (artwork + size + frame + mount); a live preview renders on a wall with furniture.
3. Writes title and story in both languages; picks rooms and moods; uploads the styled photo; sets the discount mode.
4. Publishes after validation (no overlaps; fits the reference wall).

*P2:* arranges pieces freely in the Studio's curator mode.

## A3 · Fulfil an order (P1) — Hany

1. New orders land in *Needs action* (COD to confirm, InstaPay to verify) or directly in *To produce* (paid by card or wallet).
2. Confirming or verifying moves the order to *Confirmed*: one production job per line; materials reserved.
3. Production board: print (batched by size) → frame → quality check with a photo → packed.
4. When every line is packed: create the shipment through the courier API, print the label, hand over.
5. Courier webhooks update the order; delivered COD orders are reconciled against courier payouts.
6. Exceptions: a failed quality check creates a reprint job; missing materials notify the customer with a new date; a cancellation before production releases materials and refunds if paid.

## A4 · Handle a damage claim (P1) — Dina

Claim form (order number + phone + photos) → appears in *Claims* → assess → approve a replacement (zero-price replacement lines linked to the claim) or a refund → close with a reason code → monthly damage report by courier and parcel class.
