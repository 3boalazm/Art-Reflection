# ART Reflection

A bilingual (Arabic / English) online art gallery, interior styling studio and framed wall-art store for Egypt. Customers discover art, compose whole walls at real scale, and receive them framed and ready to hang.

## Status

Planning and design stage. There is no app code yet — see [CLAUDE.md](CLAUDE.md) for the working rules that will govern the build.

## Where things are

| Path | What it is |
|---|---|
| [`docs/blueprint/`](docs/blueprint/README.md) | The product blueprint — source of truth. Sitemap, user journeys, Wall Studio spec, UI components, data model, admin dashboard, MVP backlog. |
| [`docs/blueprint/09-mvp-backlog.md`](docs/blueprint/09-mvp-backlog.md) | The story backlog — where build work starts. |
| [`.design/prototype/`](.design/prototype/index.html) | A static HTML/CSS design prototype of the homepage and product page (bilingual, RTL-aware), used to explore the visual design before any app code exists. |
| [`CLAUDE.md`](CLAUDE.md) | Working rules for building the app: money/units, state/data, code organization, bilingual/RTL, design/copy, security/privacy/performance. |

## Stack (planned)

Next.js (App Router) + Payload 3 CMS, PostgreSQL (Neon), Cloudflare R2 for files, Tailwind CSS, hosted on Vercel — see [`docs/blueprint/08-tech-architecture.md`](docs/blueprint/08-tech-architecture.md) for the full stack and rationale.
