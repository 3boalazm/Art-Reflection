# ADR 0001: Stack — Next.js + Payload 3 + PostgreSQL on Vercel + Neon + R2

Date: 2026-12-05   Status: accepted

## Context

ART Reflection needs a storefront, an admin, a pricing engine and the Wall
Studio renderer behind one consistent set of conventions, built and reviewed
by one small team working with Claude Code. The blueprint (D05) proposed a
stack; F-01 confirms it and pins the exact versions (08 §1, Q1).

## Decision

One Next.js 16 (App Router) + Payload 3 application, TypeScript `strict`,
managed with pnpm:

- **Framework:** Next.js 16.5, React 19, the version Payload's
  `@payloadcms/next` 3.94 supports.
- **CMS / admin / back end:** Payload 3 mounted inside the same app at
  `/admin`, generated and localized, with the Local API in server code.
- **Database:** PostgreSQL via `@payloadcms/db-postgres`, Neon in Frankfurt —
  a pooled connection for the app, a direct one for migrations.
- **Files:** Cloudflare R2, a public bucket behind `media.{domain}` and a
  private bucket served by short-lived signed URLs.
- **Hosting:** Vercel, functions in `fra1`, next to the database.
- **Styling:** Tailwind CSS 4, tokens from `DESIGN.md` once F-05 lands.
- **i18n:** next-intl, locale segment routing, ICU messages.
- **Validation:** Zod at every trust boundary, including `src/lib/env.ts`.

## Alternatives

- **Separate API + SPA** (e.g. a Laravel or Node API with a React front end):
  rejected — two codebases to keep in sync, and Payload's generated,
  localized admin would have to be rebuilt by hand.
- **A headless commerce platform** (Shopify, Medusa) as the catalog/cart
  engine: rejected — the price matrix, Wall Studio layout engine and
  Egyptian payment/shipping flows are bespoke enough that a generic
  commerce core would fight the domain more than it would save time.

## Consequences

- One deploy, one migration history, one set of environment variables.
- The Next.js version is locked to whatever `@payloadcms/next` supports; a
  Payload upgrade may force a Next.js upgrade in the same pull request.
- Server Components talk to Payload's Local API directly in `queries.ts`
  files — no extra HTTP hop for first-party reads.
