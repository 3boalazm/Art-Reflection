# ART Reflection

A bilingual (Arabic / English) online art gallery, interior styling studio and framed wall-art store for Egypt. Customers discover art, compose whole walls at real scale, and receive them framed and ready to hang.

The blueprint in `docs/blueprint/` is the source of truth. Start with its [README](docs/blueprint/README.md).

## Working on a story

1. Take the story from `docs/blueprint/09-mvp-backlog.md`. Read it, and every spec it lists, before writing code.
2. Run `azm route "<story title>" --stack next,pg`, then load the suggested sections with `azm pack <skill> --sections "..."`.
3. Use the skill that fits:
   - `aboalazm-uiux-os` for any UI;
   - `aboalazm-brand-os` for brand identity;
   - `claude-api` before any AI code;
   - `speed-engineer` for database, list, image and fetch work.
4. One story per branch and pull request. Its acceptance criteria are the test plan, and the Definition of Done (09 §3) applies.
5. Before the pull request, run the checks below, then `azm check <changed paths> --sev P2`. Fix the real P0 and P1 findings, and note false leads in the pull request.
6. If the code must differ from the blueprint, update the blueprint in the same pull request and add a row to README's decision log.

## Commands

| Task | Command |
|---|---|
| Install | `pnpm install` |
| Dev server | `pnpm dev` |
| Build · start (production) | `pnpm build` · `pnpm start` |
| Lint · types · unit tests | `pnpm lint` · `pnpm typecheck` · `pnpm test` |
| End to end | `pnpm test:e2e` |
| Migrations · seed | `pnpm payload migrate` · `pnpm db:seed` |
| Generate Payload types | `pnpm generate:types` |

## Rules

### Money, units, prices
- Lengths are integer millimetres (`*Mm`), money is integer piasters (`*Minor`), percentages are basis points (`*Bps`). No floats for money.
- Only `src/lib/pricing` computes prices, on the server. Never accept a price or total from the client; checkout re-quotes and answers `409 PRICE_CHANGED` (D16).
- Sizes come only from `resolveConfiguration()`. Never compute frame or outer sizes by hand.

### State, data, integrations
- Lifecycle changes go only through the service's transition map, and each writes an `order-events` row in the same transaction. Never edit a status field directly.
- Statuses are text with CHECK constraints. Invariants Payload can't express go in migrations.
- Side effects (email, courier, analytics, WhatsApp) are queued jobs that run after commit and are idempotent.
- Order creation and refunds take idempotency keys. Webhooks:
  - verify the signature on the raw body;
  - deduplicate by `(provider, eventId)`;
  - never move a status backwards.
- Customer URLs never show internal numeric IDs: use slugs, public IDs and hashed tokens. Order pages need the order's access token or the mobile number.
- Files upload straight to R2 through presigned URLs (Vercel caps request bodies at 4.5 MB). Private files are served by 5-minute signed URLs after a permission check.

### Code organization
- Routes stay thin: parse input, call `queries` or a service, render.
- Pure domain code lives in `src/lib/<capability>/` and imports no framework or SDK.
- `queries.ts` is `server-only` and checks permission and ownership.
- Providers sit behind ports, each with a fake for tests.
- Validate every input with Zod at the boundary. Read environment variables only through `src/lib/env.ts`.
- Server Components by default; `'use client'` only on interactive leaves. No personal data in cached HTML.

### Bilingual and RTL
- No hard-coded user-facing text: use `src/messages/{en,ar}.json` with ICU (Arabic has six plural forms).
- Logical CSS only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`). `left`/`right`, `ml-*` and `text-left` are bugs.
- Physical renders never mirror (D14): framed art, walls, room scenes, the Studio canvas. Only the interface around them mirrors.
- Western digits 0–9 in both languages, through `src/lib/format` (D07).
- Arabic letter-spacing is always 0; no uppercase or italic styling on Arabic.
- Latin names and codes inside Arabic go in `<bdi>`. Phone and email inputs are `dir="ltr"`.

### Design and copy
- Visual values come only from `DESIGN.md` tokens (story F-05): never raw hex or off-scale sizes. One accent.
- Every interactive element has hover, active, focus-visible, disabled and loading states. Every data view has loading, empty and error states.
- Sentence case, and plain verbs that say what happens; no hype words. Never invent reviews, ratings, statistics, client logos or awards. No emoji in the interface.
- Accessibility floor:
  - WCAG 2.2 AA;
  - 44px touch targets and visible labels;
  - alt text in both languages;
  - `prefers-reduced-motion` respected;
  - full keyboard paths.

### Security, privacy, performance
- Never log tokens, OTPs, receipts, card data, full addresses, or the bodies of auth and payment requests. Mask phones and emails.
- No secrets in code or in committed env files; `.env.example` holds names only.
- Analytics and pixels load only after consent. No personal data in analytics or URLs.
- First-load JS ≤ 170 KB per template (the Studio ≤ 300 KB, lazy-loaded). The LCP image has priority; every image has `sizes` and reserved space.

## Where things go (planned, 08 §3)

```
src/app/(frontend)/[locale]/   customer pages
src/app/(payload)/admin/       Payload admin
src/app/api/                   cart, checkout, pricing, walls, og, uploads, webhooks, cron, health
src/collections/  src/globals/ Payload configuration (06)
src/migrations/                Payload migrations + hand-written constraints
src/lib/<capability>/          domain logic, services, queries, adapters
src/components/                ui, layout, physical, catalog, product, walls, commerce, account, content
src/messages/                  en.json, ar.json
DESIGN.md · .design/brief.md   design system (F-05)
docs/adr/                      architecture decisions
```

## azm

- Before a task: `azm route "<task>" --stack next,pg`; then `azm pack <skill> --sections "..."`.
- After a task: `azm check <path> --sev P2` (add `--json` for tooling).
- `azm run` calls the API and bills the account. Use it only when the owner asks.
