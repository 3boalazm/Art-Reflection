# ART Reflection

A bilingual (Arabic / English) online art gallery, interior styling studio and framed wall-art store for Egypt. Customers discover art, compose whole walls at real scale, and receive them framed and ready to hang.

## Status

Foundation stage, live at [art-reflection.vercel.app](https://art-reflection.vercel.app). The Next.js + Payload app skeleton, bilingual (en/ar, RTL) routing and the home page are built and deployed; the catalog, product pages, cart/checkout and Wall Studio are **not built yet** — the home page's artwork grid is placeholder content, labeled as such on the page itself. See [CLAUDE.md](CLAUDE.md) for the working rules that govern the build, and [`docs/blueprint/09-mvp-backlog.md`](docs/blueprint/09-mvp-backlog.md) for what ships next.

## Where things are

| Path | What it is |
|---|---|
| [`docs/blueprint/`](docs/blueprint/README.md) | The product blueprint — source of truth. Sitemap, user journeys, Wall Studio spec, UI components, data model, admin dashboard, MVP backlog. |
| [`docs/blueprint/09-mvp-backlog.md`](docs/blueprint/09-mvp-backlog.md) | The story backlog — where build work starts. |
| [`.design/prototype/`](.design/prototype/index.html) | A static HTML/CSS design prototype of the homepage and product page (bilingual, RTL-aware), used to explore the visual design before any app code exists. |
| [`CLAUDE.md`](CLAUDE.md) | Working rules for building the app: money/units, state/data, code organization, bilingual/RTL, design/copy, security/privacy/performance. |

## Stack

Next.js (App Router) + Payload 3 CMS, PostgreSQL (Neon), Cloudflare R2 for files, Tailwind CSS, hosted on Vercel — see [`docs/blueprint/08-tech-architecture.md`](docs/blueprint/08-tech-architecture.md) for the full stack and rationale.

## Local development

```bash
pnpm install
cp .env.example .env.local   # fill in DATABASE_URL etc. (names only in .env.example)
pnpm payload migrate         # schema comes from committed migrations only — dev auto-push is disabled (push: false)
pnpm dev
```

Checks before a pull request: `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm build` · `pnpm test:e2e` (CI runs all of these).
