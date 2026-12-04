# ADR 0005: Tag-based caching, with price and stock never read from cache

Date: 2026-12-05   Status: accepted

## Context

Catalog pages (home, listings, product pages, collections, gallery walls)
are expensive to render per request at scale, but prices and availability
change and must never be stale where money or stock is at stake (D16, 08 §4).

## Decision

- Catalog pages are cached per locale, tagged by every document they render
  (`artwork:{id}`, `pricing`, `stock`, …) with a one-day safety lifetime.
  Payload's `afterChange`/`afterDelete` hooks call `revalidateTag` on
  publish; a price-rule save revalidates `pricing`.
- Listing queries with filters are cached per normalized query key for five
  minutes.
- Cart, checkout, payment, account, track-order and Studio data are
  `Cache-Control: private, no-store` — never cached.
- The authoritative price quote (add-to-cart, checkout render, the order
  transaction) always reads the database directly, never a cache, however a
  page may have displayed the price (D16).
- The locale lives in the URL and is the only cache dimension for text;
  nothing personal (cart count, saved state) renders into cached HTML.

## Alternatives

- **Cache everything briefly and accept staleness:** rejected for pricing
  and stock — a sold-out piece or an old price reaching checkout is a
  trust and money problem, not a UX nit (D16).
- **No caching, render every catalog page per request:** rejected —
  unnecessary database load for pages that change only when someone
  publishes or edits them.

## Consequences

- Every catalog data loader must declare its cache tags; a new field shown
  on a cached page (e.g. a new price display) means tagging that loader
  with `pricing`.
- The pricing and stock modules own `revalidateTag` calls — no other code
  path may bypass them and leave a stale tag uninvalidated.
