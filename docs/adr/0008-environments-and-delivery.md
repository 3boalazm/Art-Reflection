# ADR 0008: Environments and delivery — real state, F-03

Date: 2026-12-05   Status: accepted (partial — see open items)

## Context

F-03 (08 §1, §13) asks for the full production environment: a Vercel Pro
project, Neon Postgres with a branch per preview, Cloudflare R2 buckets,
Upstash Redis, Sentry, a log drain, external uptime checks, preview seeding,
a migrate-before-deploy pipeline, and one canonical host with HSTS.

Most of these are third-party accounts and billing decisions, not code —
they need the project owner's own dashboard access and payment method, which
this record cannot act on. This ADR states, honestly, what is real today,
what this story actually shipped, and what is still open and whose decision
it is.

## Decision

Ship the piece that is genuinely code and safe to do without the owner's
further input — Sentry error monitoring — and record the real state of
everything else rather than build against placeholder or absent credentials.

### Vercel — Hobby plan today

The project (`art-reflection`, team `mustafa-aboalazm-s-projects`) is on
Vercel's Hobby plan. The blueprint requires Pro for commercial use and
minute-level Cron (08 §1). **Open item, owner's call:** upgrade to Pro —
this is a billing decision with a monthly cost, not something to do
silently. Functions already deploy to `fra1` by default (no explicit
region override needed on Hobby either); re-confirm this once Pro-only
settings (if any) are configured.

### Neon (Postgres) — real, already connected

`DATABASE_URL` and `DATABASE_URL_UNPOOLED` are already set on the Vercel
project with real values (comments: "Neon pooled connection string" /
"Neon direct connection, for migrations"). The app has booted against this
database since F-01, and F-01/F-02 are live on it. Neon is also connected
as a Vercel Marketplace integration at the team level, free tier, with
Frankfurt (`fra1`) among its supported regions — matching the spec's
requirement to host the database in Frankfurt, next to the `fra1`
functions. Nobody who worked on this story had access to the Neon
dashboard itself, so the project's actual configured region could not be
read back directly from the connection string (its value is encrypted in
Vercel, and this story did not decrypt it) — next time someone has
dashboard access, confirm the Neon project region shows `fra1` (Frankfurt)
and record it here.

**A branch per preview** (Neon–Vercel integration) is not yet attached to
this specific project — the integration exists at the team level
(`projects: []`) but hasn't been connected to `art-reflection` yet. Open
item for the owner: attach it from the Vercel Storage tab (a few clicks,
no new account needed, still free tier).

### R2 (Cloudflare) — env var slots exist, values are placeholders

`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
`R2_PUBLIC_BUCKET`, `R2_PRIVATE_BUCKET` and `NEXT_PUBLIC_MEDIA_URL` already
exist on Vercel with descriptive comments, but the owner confirmed directly
that these are empty placeholders, not real Cloudflare credentials yet.

Payload also has no uploads-enabled collection yet — no `Media` collection
exists in `src/collections/` — so there is nothing in the app that would
use R2 today. This story deliberately does **not** install
`@payloadcms/storage-s3` or wire any storage adapter: doing so against
empty credentials risks breaking Payload's boot for no benefit, and wiring
a provider with no caller is exactly the premature-abstraction CLAUDE.md
warns against. **Open items, owner's call:** create the public bucket
(behind `media.{domain}`, once a domain exists) and the private bucket,
with CORS allowing direct uploads only from the site's own origins, and put
the real credentials in the existing env var slots. The storage adapter
itself is deferred to whichever story first adds an uploads collection
(CAT-02/CAT-03 are the likely candidates).

### Upstash Redis — connected at the team level, not attached here

Upstash is connected as a Vercel Marketplace integration at the team
level, free tier, same as Neon — but not yet attached to this project.
`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` exist as env var
slots with no descriptive comment, almost certainly empty placeholders.

There is no rate-limited endpoint anywhere in the codebase yet (no auth, no
checkout, no webhook handler) for `@upstash/ratelimit` (ADR 0007) to
protect. This story does not add the rate-limiting library — there is
nothing for it to call. **Open items:** attach the integration to this
project from the Storage tab, and wire `@upstash/ratelimit` into the first
story that adds a sensitive endpoint (E07/E08: auth, checkout, webhooks).

### Sentry — wired in this story

`@sentry/nextjs` is installed and configured for this Next.js 16 App
Router project: client, server and edge runtimes, releases tagged with the
Vercel-provided git commit SHA, and source-map upload that is a no-op
without a configured auth token. See the pull request for the exact files.
The SDK is designed to no-op safely with an empty or missing DSN, so this
is safe to ship regardless of whether the existing `SENTRY_DSN` /
`NEXT_PUBLIC_SENTRY_DSN` values turn out to be real — the owner was not
sure either way. **Open item:** after the next deploy, check the Sentry
dashboard (sentry.io) to confirm whether events and releases are actually
showing up; if `SENTRY_DSN` is empty, create a Sentry project and set it.

### Log drain and external uptime checks — not connected

Nothing is connected yet, and no vendor has been chosen. **Open item,
owner's call** — realistic options to pick from, not a recommendation:

- Log drain: Better Stack, Axiom, or Datadog (all have a Vercel log-drain
  integration).
- External uptime checks: UptimeRobot, Better Stack, or Checkly.

### Domain, canonical host and HSTS — deferred

The project has no custom domain yet, only the default `*.vercel.app`
ones. "One canonical host with 301 redirects, HSTS on" (08 §13) needs a
real domain first. **Open item:** once a domain is bought/pointed at the
project, add it in Vercel, set it as the canonical production domain, and
confirm HSTS and the 301 redirect from any secondary domain/alias.

### Preview seeding and the migrate-before-deploy pipeline — not yet, by design

08 §13's pipeline (`… → payload migrate (unpooled URL, lock_timeout) →
trigger the production deploy …`) and "preview deployments are seeded
automatically" both depend on `src/migrations/` actually containing
migrations. It doesn't yet — `src/migrations/.gitkeep` is still the only
file there. Building a migrate/seed pipeline step with nothing for it to
run would be make-believe, not infrastructure. This is F-04's job
(database conventions, migrations and seeds), not F-03's to fake.

## Alternatives

- **Provision Neon/Upstash/R2/Sentry resources directly via this session's
  tools, since Neon and Upstash are already Vercel Marketplace
  integrations:** rejected for this pass. No tool here exposes a way to
  provision a Neon database or an Upstash store through the Vercel API —
  only Vercel's own Blob storage has a dedicated creation tool — and
  creating any new resource, account or credential is the owner's decision
  to make and authorize per action, not something to do silently even
  where a tool existed.
- **Build the rate-limiting and R2 storage-adapter code now, ready for real
  credentials later:** rejected — there is no caller for either yet
  (no sensitive endpoint, no uploads collection), so the code would be
  unused abstraction with nothing to test it against.

## Consequences

- Error monitoring exists from this point on, even before every other
  piece of F-03's infrastructure is real.
- The remaining F-03 work is entirely the owner's: a Vercel plan upgrade
  (billing), real R2 credentials, attaching the Upstash integration,
  confirming the Sentry DSN, choosing a log-drain and uptime-check vendor,
  and pointing a domain at the project. None of it blocks F-04 (database
  conventions, migrations and seeds), which can proceed against the
  already-working Neon connection.

## Addendum (2026-12-05): production deploy failure — dev-push marker

The production deployment of `cc84e1b` failed (`pnpm run vercel-build`
exited 13) while GitHub CI on the same commit was green, leaving the
production alias on the previous successful deployment (`4630c21`).

**Root cause** (verified in the installed `@payloadcms/drizzle@3.94.2`
source, not guessed): `migrate()` in `dist/migrate.js` stops on an
interactive prompt — *"It looks like you've run Payload in dev mode…
Would you like to proceed?"* — whenever `payload_migrations` contains a
`batch = -1` row. That row is the marker `pushDevSchema` writes after
auto-pushing a dev schema. It exists in the production database because
the app ran against it in dev auto-push mode before F-04 generated real
migrations (ADR 0009). Locally the prompt could be answered `y`; in
Vercel's non-interactive build it cannot, and plain `payload migrate`
has no bypass flag in 3.94.2 (`--forceAcceptWarning` only reaches
`migrate:create`/`migrate:fresh`). Setting `NODE_ENV=production` alone
does **not** skip this prompt — it only stops new dev pushes.

**Fix shipped with this addendum:**

- `vercel-build` now runs `NODE_ENV=production payload migrate` first,
  so production conditions are selected and no dev push can start.
- `postgresAdapter({ push: false })` in `payload.config.ts`: the schema
  only ever changes through committed migrations, in every environment.
  Local development now runs `pnpm payload migrate` before `pnpm dev`.
- CI gained `Build` and `E2E tests` jobs, so a green GitHub run again
  means "builds", not just "lints and unit-tests".

**One-time data cleanup still required in the production database**
(owner, Neon SQL editor, before the next production deploy):

```sql
SELECT name, batch FROM payload_migrations ORDER BY batch;  -- expect a batch = -1 row
DELETE FROM payload_migrations WHERE batch = -1;            -- only after confirming the real migrations are recorded with batch > 0
```

**Region discrepancy, still open:** this ADR records functions deploying
to `fra1` by default, but the failed deployment's metadata showed
`iad1`. The project lives in a Vercel team this record's authors cannot
read from here; confirm the project's function region (and the Neon
project region) in the dashboard and correct whichever is wrong —
explicitly pinning `fra1` in `vercel.json` is **not** done blind, because
whether a Hobby project may select a non-default region is itself
unverified and a wrong guess could break the deploy it means to fix.

## Addendum 2 (2026-12-05): preview/production database isolation

Review round 2 found the sharper hazard behind the addendum above:
Vercel **Preview** deployments run the same `vercel-build`, i.e.
`payload migrate`, but Neon preview branches are not attached to this
project (see "A branch per preview" above) — so preview environment
variables point at the production database. Once CAT-01 adds migrations,
a preview build could apply a PR's migrations to production before the
PR merges. Deleting the `batch = -1` marker fixes the prompt; it does
not fix this.

**Rule adopted:** no preview may modify production, and no migration may
touch a real database unless it is part of an approved release. Enforced
in code (`scripts/vercel-build.mjs`, the `vercel-build` entry point):

- Target from `VERCEL_ENV`; database identity from the new
  `DATABASE_ENVIRONMENT` variable, set per Vercel environment scope.
- A preview target whose database is declared `production` (or a
  production target declared `preview`) **fails the build before running
  anything**.
- Migrations run only for production targets, or for preview targets
  explicitly marked `DATABASE_ENVIRONMENT=preview`. An unmarked preview
  builds without migrating — which is today's safe state until the
  integration below is attached.
- CI gained a `Vercel build (migrations)` job: against a throwaway
  PostgreSQL service it runs the real `vercel-build`, asserts both
  migrations are recorded with no `batch = -1` row, and re-runs migrate
  to prove the no-op/no-prompt behavior. `--plan` mode lets CI assert the
  decision table without building.

**Owner checklist to complete the isolation** (dashboard actions, in
order):

1. Snapshot/back up the Neon production project.
2. `SELECT name, batch FROM payload_migrations ORDER BY batch;` —
   confirm `20261205_111414_baseline` and
   `20261205_120000_infra_conventions` are recorded with `batch > 0`,
   then delete only the `batch = -1` row.
3. Attach the Neon–Vercel integration to this project so each preview
   deployment gets its own Neon branch, with pooled + unpooled
   connection strings scoped to Preview.
4. Set `DATABASE_ENVIRONMENT=production` in the Production scope and
   `DATABASE_ENVIRONMENT=preview` in the Preview scope.
5. Confirm the Neon project region and the Vercel function region
   (the `fra1`/`iad1` discrepancy above) and record both here.
6. Re-run a Preview deployment: it should now migrate only its own
   branch and go green; then confirm the production deployment.

## Addendum 3 (2026-12-05): strict identity checks — declared AND actual

Review round 3: addendum 2's gate trusted the *declared*
`DATABASE_ENVIRONMENT` name. Two gaps remained: production targets
migrated with the declaration unset or set to `development`, and a
preview that skipped migrations could still **boot at runtime against
the production database**. Migration isolation ≠ runtime isolation.

**Now enforced in code** (`scripts/vercel-build.mjs` decision table +
boot guard in `src/lib/env.ts`, both CI-asserted):

- Production migrates **only** with `DATABASE_ENVIRONMENT=production`
  explicitly **and** the unpooled host matching `NEON_PRODUCTION_HOST`.
  Unset/mismatched/wrong-host production builds fail closed — note this
  means the production deploy stays red until step 4 below is done,
  deliberately.
- Preview migrates only with `DATABASE_ENVIRONMENT=preview` **and** both
  configured hosts verified different from `NEON_PRODUCTION_HOST`.
  Preview+`production`/`development` declarations fail; preview with
  hosts known to be production fails even in the skip-migrations path.
  The one tolerated state remains preview+unset (builds, never migrates)
  — Vercel creates previews automatically, so failing them would break
  every PR until the scopes below are set. It is **not** full isolation.
- Development targets require `DATABASE_ENVIRONMENT=development` and
  refuse known production hosts.
- Runtime: `src/lib/env.ts` refuses to boot a preview whose pooled or
  unpooled host is the production host (unit-tested in
  `src/lib/env.test.ts`), and refuses a production boot declared as a
  non-production database.
- CI (`Vercel build (migrations)`) now asserts the full 16-case decision
  table, the three committed migrations by name, and a planted legacy
  `batch = -1` diagnostic: migrate must detect/preserve the marker,
  never silently migrate past it.

**Actual state vs. owner-pending** (do not conflate a green preview
build with completed isolation): code enforcement is merged-ready;
Neon-side isolation is still pending the dashboard actions — snapshot,
verify + delete only the marker row, attach the Neon–Vercel integration,
set `DATABASE_ENVIRONMENT` per scope **and** `NEON_PRODUCTION_HOST`
(production unpooled hostname, not a secret) in both scopes, confirm
regions. Until then previews build without migrating and production
deploys fail closed at the identity check — both safe, neither complete.

## Addendum 4 (2026-12-06): Preview gets its own Neon branch and the sample catalog

The production database holds the catalog tables but, by design, no works:
`scripts/seed.ts` loads sample works with placeholder prices and refuses
to run against production. The live shop therefore shows no works until
real catalog data exists (business questions Q4 to Q10).

Previews show the sample catalog instead, on their own database:

- `scripts/vercel-build.mjs`: a Preview that is cleared to migrate (declared
  `preview`, both hosts different from `NEON_PRODUCTION_HOST`) now also runs
  `scripts/seed.ts --catalog-only` after `payload migrate`. The seed is
  idempotent and re-checks production on its own. A deploy never seeds production (see Addendum 5 for the one by-hand exception).
  CI asserts this in the isolation matrix (`seedPreviewCatalog`).
- Owner steps (Neon and Vercel dashboards), in this order:
  1. Create a Neon branch for previews from the production branch's project
     (or enable the Neon integration's "branch per preview" and connect it to
     this Vercel project, which currently has no connected project).
  2. In Vercel, set `DATABASE_URL` and `DATABASE_URL_UNPOOLED` in the
     **Preview** scope to that branch's pooled and unpooled strings. Today
     Preview shares the production strings.
  3. Set `DATABASE_ENVIRONMENT=preview` and `NEON_PRODUCTION_HOST` (the same
     value as in Production) in the **Preview** scope.
  Doing step 3 before step 2 makes every Preview build fail closed, on purpose.


## Addendum 5 (2026-12-06): the owner opened the production store on the sample catalog

Decision by the owner: the live store shows the sample catalog now, ahead of
real catalog data. It is the same catalog Previews use (37 sample works,
placeholder prices, unpriced delivery) and the store is in `preview` mode, so
every page carries the banner that says so and orders are recorded as
requests with nothing charged. It must be replaced with the real catalog
(Q4 to Q10) before the store takes payment.

- Loaded once, by hand, on 2026-12-06: `tags 33, artworks 37, art-collections 4,
  print-sizes 4, frame-profiles 4, mount-options 2, pricing-tiers 3,
  price-rules 39, wall-bundle-rules 3, shipping-zones 5`, store mode `preview`.
- `scripts/seed.ts` still refuses production. The only way past the refusal is
  `--catalog-only --allow-production=<host>`, where `<host>` must equal the
  host the unpooled database URL really points at. It is refused on a platform
  build (`VERCEL_DEPLOYMENT_ID`) and in CI, so a deploy never rewrites
  production data, and without `--catalog-only` it refuses, so the local-dev
  owner account is never created there.
- The seed runs outside a request, so it cannot revalidate the storefront
  cache; the catalog snapshot (`revalidate: 300`) catches up within five
  minutes. Staff edits made in the admin revalidate it as usual.
- Re-running the seed overwrites staff edits to seeded rows (it only adds or
  corrects, never deletes). Once staff start editing the live catalog, do not
  run it against production again.
