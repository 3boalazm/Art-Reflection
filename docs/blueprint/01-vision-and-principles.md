# 01 · Vision & principles

## The thesis

ART Reflection is not trying to be the biggest frame shop in Egypt. It aims to be the smartest and most beautiful way to choose art and style it at home.

A visitor isn't buying a picture in a frame. They are discovering their taste, imagining their room, composing a wall, and receiving a finished result that is ready to hang.

**Category:** online art gallery + interior styling studio + custom wall-art platform.

## The three pillars

| Pillar | Promise | What delivers it | Phase |
|---|---|---|---|
| **Discover** | Find art that feels like you — اكتشف فن يشبهك | Explore by feeling, room, style, color and size; collections with a point of view; artists and their stories; Find Your Reflection quiz | P1 (quiz P2) |
| **Create** | Design your space — صمم مساحتك | View in a room; curated gallery walls; Wall Studio; your own wall photo; frame your photo; custom artwork | P1 → P3 |
| **Collect** | Own a piece of art — امتلك قطعة فنية | Artist stories; limited drops with identity cards; premium packaging, hanging map and care card | P1 → P3 |

## Where we compete

The vision's scan of the local market found competitors already offering hundreds of designs, many frame colors, photo customization and local payment options (cash on delivery, InstaPay, wallets). Those are table stakes. We compete on four axes:

1. **Art curation** — fewer, better works, each with an artist and a story, instead of a large undifferentiated catalog.
2. **Personalization** — customers design their own wall and frames.
3. **Interior experience** — customers see the work at real scale in a room, then on their own wall, before buying.
4. **Brand value** — story, artists, quality, packaging and an unboxing that feels like receiving art.

## Product principles

Every feature and screen is checked against these. When two principles conflict, the earlier one wins.

1. **The art is the hero.** The interface recedes: generous space, large images, quiet chrome. No discount banners, countdown timers or badge clutter.
   *In practice:* grids show art first and price second; one accent color, used sparingly.
2. **Real scale, always.** Every preview has true proportions, and every product shows both the artwork size and the final framed size.
   *In practice:* one renderer (`FramedArtwork`) computes geometry in millimetres for product pages, room scenes, gallery walls and the Studio.
3. **Guide before filtering.** Start from feelings, rooms and curated walls; offer raw filters second.
   *In practice:* moods and rooms are first-class navigation, not hidden facets.
4. **Curate, don't pile.** Every artwork has an artist and a story; every collection has a point of view.
   *In practice:* an artwork can't be published without story, tags, alt text in both languages and rights information.
5. **One wall, one decision.** Several pieces are bought in one action, with one price, one discount and one hanging plan.
6. **Bilingual by design.** Arabic is designed, not translated: its own typography, direction and copy.
7. **Mobile first, on real networks.** Plan for most traffic arriving on phones from Instagram, Facebook and WhatsApp links; pages must be fast on a mid-range Android phone over 4G.
8. **Honest commerce.** No fake urgency, invented reviews or hidden fees. Lead time, delivery fee and final size are visible before checkout.
9. **The box is part of the product.** Packaging, hanging map, care card and the damage policy are designed, not afterthoughts.

## Non-goals for P1

- An open marketplace where any artist uploads work (we curate).
- WebAR (P3), customer photo uploads (P2), the interactive Studio (P2).
- Square or custom sizes (D17), international shipping, native apps, loyalty points, subscriptions.
- Trade accounts for interior designers (P3).

## Success measures

**North star: walls completed per month** — delivered orders with two or more framed pieces. It measures the strategy (selling walls, not single frames) and rises with order value.

| Phase | Measures |
|---|---|
| P1 | Conversion rate; average order value (AOV); share of orders with 2+ pieces; product page → add-to-cart rate; room preview usage and its link to add-to-cart; checkout completion by payment method; COD confirmation and delivery success (return-to-origin rate); damage rate; on-time dispatch; 90-day repeat purchase |
| P2 | Studio adoption (sessions that open it); Studio completion (a priced wall with 2+ pieces); Studio → cart; AOV with vs. without Studio; quiz completion and quiz → purchase; share rate |
| P3 | Drop sell-through; active trade accounts; real-home submissions |
| Guardrails | Core Web Vitals; refund and claim rate; support contacts per order; unsubscribe rate |

Targets are set after 4–6 weeks of baseline data. Hypotheses to test from day one: wall orders have a materially higher AOV than single pieces; using the room preview raises add-to-cart.

## Design intake (captured from the vision)

This is the input for the Direction phase (story F-05, studio UI/UX system §1–2). Tags: `[dev]` the owner's words, `[ref]` a reference, `[biz]` the business itself.

| Intake item | Answer | Source |
|---|---|---|
| Business | Curated wall art: framed prints and ready-made gallery walls, made to order, delivered across Egypt | [dev] |
| Buyer | Design-aware households — new homes, renters, gift givers; interior designers later | [dev]; personas in [03](03-user-journeys.md) are assumptions to validate |
| Market and position | Egypt; premium but accessible (above mass poster shops, below original art) | [dev] "premium"; the exact price position is an assumption — confirm |
| Main action | Add to cart (one piece) · Add the whole wall to cart (gallery walls and Studio) | [dev] |
| Feel in three words | Editorial · gallery-calm · personal | [dev] |
| Language | Arabic and English, both first-class; Western digits proposed (D07) | [dev] / proposal |
| Own assets | None yet — logo, colors, type and photography are pending (Q11, Q12) | — |
| Stack | Proposed Next.js + Payload (D05) | proposal |

### References — what we take, what we leave

| Reference | Take (the principle) | Leave |
|---|---|---|
| The Poster Club — primary reference | Art presented as culture: curated collections, artists with a voice, frame and passepartout options, in-room views, a wall designer that totals the wall before purchase | Its identity, copy, photography and signature effects |
| Desenio | Effortless catalog navigation: shop by room, style, color and size; gallery-wall bundles; cohesive sets | Promotion-heavy merchandising |
| Artfully Walls | Curation; print and paper quality made visible; deep framing options; ready gallery walls | Its look |
| Saatchi Art | "View in my room" in the browser as a confidence tool | Marketplace scale and original-art complexity |
| King & McGaw | The frame as a crafted object; transparency on rights, materials and details | Dense traditional catalog |
| Cereal, Ark Journal, Ace Studio × Dinah Wakefield | Editorial pacing: large images, strong type, white space, measured motion | Literal layouts |

**Anti-references** `[dev]`: stores crowded with cards, prices, discounts and banners; looking like a home-accessories shop; any clone of Desenio or Frameium.

**Mode map** (sets the level of ambition per surface):

| Mode | Surfaces |
|---|---|
| Persuade | Home, collections, gallery walls, artists, product pages |
| Operate | Studio tools, cart, checkout, account, admin |
| Read | Journal, artist stories, help and care |

### Notes for the Direction phase

The studio's design rules, applied to this vision:

- **Ground color (superseded by D22).** This section originally proposed a near-neutral gallery white, reserving warm ivory for editorial surfaces only, specifically to avoid the generic cream + serif + terracotta look. The owner was shown this conflict directly ahead of a formal F-05 intake and confirmed the opposite: a warm cream ground throughout, carried from the already-built prototype (`.design/prototype/`, `DESIGN.md`). Product photography's color fidelity against a warm ground is a real tradeoff worth watching once real catalog images replace placeholders, not a settled non-issue.
- **One accent (superseded by D22).** This section proposed testing a deep blue inspired by Egyptian blue, to tie the brand to Egyptian heritage. The owner confirmed a terracotta/accent red instead, from the same prototype. The Egyptian-blue idea is not pursued for P1; it remains available as a future brand exploration (`aboalazm-brand-os`) if the owner wants to revisit it.
- **Numbering only for real sequences.** The vision's home sketch numbers every section ("01 / DISCOVER"). Keep numbers for the Discover → Create → Collect spine, which is a sequence; drop them, and all-caps tracked eyebrows, everywhere else.
- **Sentence-case labels.** "Add the whole wall to cart", not ALL CAPS. Uppercase is at most a Latin-only style decision; Arabic never uses it.
- **The one bold thing:** art at large scale on a real wall. Motion stays quiet: one orchestrated moment per page (home: a wall composing itself).
- **Honesty in imagery.** Until customers send real photos (P3), "real spaces" are our own styled shoots, labeled as such.

## Brand lines

| English | Arabic |
|---|---|
| Your walls are a reflection of you. | فن يعكس شخصيتك، ومساحة تحكي حكايتك. |
| Discover art. Create your space. Make it personal. | اكتشف الفن. صمّم مساحتك. واجعلها تشبهك. *(draft — copywriter to confirm)* |
