# ADR 0003: Side effects run through Payload's jobs queue as a transactional outbox

Date: 2026-12-05   Status: accepted (confirmed by implementation, F-07 — one gap, see "Verification — F-07")

## Context

Emails, courier calls, analytics and WhatsApp messages (P2) are side effects
of a database change (an order placed, a status moved). If a request fails
halfway, those side effects must not be lost, and must not fire twice when
the request is retried (D19).

## Decision

Every side effect is enqueued as a Payload job in the same transaction as
the change it follows. Vercel Cron and Next's `after()` both run the
queue — `after()` is the real-time path on every request that enqueues a
job; Vercel Cron is the catch-up safety net, at whatever cadence the
project's Vercel plan allows (see "Verification — F-07": daily on the
current Hobby plan, every minute once the project moves to Pro). Each job
handler is idempotent: safe to run twice for the same input, keyed the way
its provider expects (06, D19).

## Verification — F-07

**Real, blocking deploy failure found and fixed while landing this story:**
Vercel's build ran `payload migrate` for real and hit an interactive
confirm prompt — `payload-migrations` already holds a `batch: -1` row,
which `@payloadcms/drizzle`'s `migrate()` treats as "this database has had
schema dev-pushed to it outside of migrations" and refuses to proceed past
without a y/N confirmation. A non-interactive build has no TTY to answer
it, so the build failed (`pnpm run vercel-build` exit 13). Root cause,
read from `@payloadcms/db-postgres/dist/connect.js`: `connect()` auto-pushes
schema whenever `NODE_ENV !== 'production' && PAYLOAD_MIGRATING !== 'true'
&& this.push !== false` — `payload.config.ts` never set `push`, so any
local `pnpm dev` run pointed at the real `DATABASE_URL` (e.g. after a
`vercel env pull`, during F-04's work) would silently dev-push against the
real database and write that sentinel row. `payload.config.ts` now sets
`db: postgresAdapter({ ..., push: false })` so this can never happen again,
in any environment, regardless of `NODE_ENV`. **Not yet resolved:** the
existing `batch: -1` row already in the real database still blocks every
future `payload migrate` run until a human removes it directly (Payload's
own migrate code only filters it in memory for one run, it never deletes
it) — this needs the project owner's own action against the real database,
not a code change; see the pull request for that decision.

No business-domain collection exists yet that produces a side effect to
enqueue (cart/checkout/orders land in CHK/ORD/PRC-\* — see 09's backlog).
F-07 ships the generic machinery this ADR commits to — real, tested, with
no placeholder business task — so every later story only has to register
its own task:

- **`payload.config.ts`'s `jobs` config is genuinely enabled** (`src/lib/jobs/service.ts`'s `jobsConfig`), with one real task, `queue-self-check` — not a
  business feature. Payload only turns the jobs system (and the
  admin-visible `payload-jobs` collection) on once at least one task is
  registered (`jobs.enabled` is `Boolean(tasks.length || workflows.length)`,
  verified in `@payloadcms/db-postgres`'s own sanitize step), so an empty
  task list would have left the queue entirely off. This task exists so the
  real, shipped queue can be proven end to end by this story's own
  integration test (`src/lib/jobs/service.integration.test.ts`); no
  production code path ever queues it. The first real business task is a
  second, ordinary entry in the same array.
- **`src/lib/jobs/service.ts`** exports `enqueueJob()` (wraps
  `payload.jobs.queue`, requiring the caller's own `req` so the job row
  joins its transaction — mirrors `src/lib/audit/service.ts`'s
  `recordAuditLog`) and `runDueJobs()` (wraps `payload.jobs.run`, looping
  until the queue reports empty or a 40-second claim budget is spent —
  `payload.jobs.run` claims and runs at most one batch per call, confirmed
  by reading `@payloadcms/db-postgres`'s `runJobs` operation, not assumed).
  `enqueueJob` also calls Next's `after()` so a request that queues a job
  triggers an immediate run without waiting for the cron, as this ADR
  already specifies; `after()`'s own "called outside a request scope" error
  is the one case it swallows (a standalone script or this story's
  integration test, not a caller bug).
- **`src/app/api/cron/jobs/route.ts`** is the every-minute runner. It
  requires `CRON_SECRET` as a bearer token (now a required env var, not
  optional — tightened in this story since an unset secret would otherwise
  accept unauthenticated runs) and exports `GET`, not `POST` — Vercel Cron
  Jobs send `GET` (path-based schedules default to `POST`; verified against
  Vercel's own cron-jobs docs, not assumed from a generic REST habit).
  `vercel.json`'s `crons` entry for this path is also what Next's Sentry
  plugin reads to automatically wrap the route's request span with a cron
  monitor check-in (`next.config.ts`'s `_experimental.vercelCronsMonitoring`,
  verified in `@sentry/nextjs`'s own build-time config code) — no
  `Sentry.captureCheckIn` call needed in the route itself. **Resolved
  after a real failed deployment:** an every-minute Vercel Cron schedule
  needs at least a Pro plan; this project's actual account is Hobby, and
  Vercel's own build step refused the deploy outright ("Hobby accounts are
  limited to daily cron jobs... Upgrade to the Pro plan to unlock all Cron
  Jobs features on Vercel"). The owner chose, for now, to run
  `vercel.json`'s cron daily (`0 0 * * *`) rather than upgrade the plan.
  This is a real, owner-confirmed gap from 08 §5's "every minute": the
  primary delivery path stays real-time regardless (`after()` runs the
  queue on every request that enqueues a job), but a job whose `after()`
  run never completed now waits up to 24 hours for the daily catch-up
  instead of up to one minute. Moving the project to Vercel Pro and
  changing `vercel.json`'s schedule back to `* * * * *` restores the
  spec's cadence exactly; no other code changes are needed to do that.
- **`src/lib/jobs/cairo-time.ts`** resolves Egypt's current local hour from
  the `Africa/Cairo` IANA zone through `Intl`, rather than hand-coding a
  fixed UTC offset or the DST calendar rule. Egypt's DST rule (Law No.
  34/2023: last Friday of April to last Thursday of October) has already
  changed once since this project's blueprint was written, which is exactly
  why: Node's bundled ICU time-zone database tracks the rule, this code
  doesn't have to.
- **Admin visibility of failed jobs** — the acceptance criterion this ADR's
  "no extra infrastructure" line implies — needed one explicit override:
  Payload's default jobs collection ships `admin: { hidden: true }`
  (verified in `@payloadcms/db-postgres`'s `getDefaultJobsCollection`), so
  `jobsConfig.jobsCollectionOverrides` flips that to `false`. Without it,
  the collection would exist and work correctly but never appear in
  `/admin`'s navigation.
- **The integration test this story's acceptance criteria require** ("a
  rolled-back transaction leaves no job") needed a real Postgres connection
  that didn't exist in CI before this story — 08 §13's pipeline already
  promised "unit + integration (PostgreSQL service)", but `.github/workflows/ci.yml` only ever ran unit tests. This story adds the missing
  `integration-tests` job (a disposable `postgres:16` service container,
  `payload migrate`, then `pnpm test:integration` against a separate
  `vitest.integration.config.ts`) rather than deferring it, since the
  acceptance criterion is meaningless without it. This closes a real,
  pre-existing gap between 08 §13 and what CI actually ran; it isn't a
  blueprint change.
- **Not run against a real database by this story's own author**: the
  environment this story was implemented in has neither Docker nor the
  project's shared Neon credentials wired for throwaway schema/test use, so
  `pnpm test:integration` was sanity-checked (it fails with `ECONNREFUSED`
  against a deliberately-wrong port, not a code or type error) but never
  run to a real pass. CI's new `postgres:16` service job is what will
  actually prove it on this story's own pull request.

**Deferred, and to which story:** the per-business schedules 08 §5's table
names have nothing real to run yet and are not built here —
payment-attempt status checks and order-completion schedules need CHK/ORD;
hold expiry needs the inventory-hold story (06 §9); shipment polling needs
the shipping/courier story; daily digests and reconciliation reminders need
the reporting stories. The weekly logical backup is explicitly a separate
GitHub Actions workflow per 08 §5's own table, never this queue.

## Alternatives

- **Fire side effects inline, after the database commit:** rejected — a
  crash between commit and the side effect silently drops it, with no
  record that it was ever supposed to happen.
- **A separate message queue** (SQS, a Redis stream): rejected for P1 — more
  infrastructure to run and monitor than the order volume justifies; revisit
  if Payload's jobs queue becomes a bottleneck.

## Consequences

- Nothing is lost or double-sent when a request fails partway, at the cost
  of side effects being eventually consistent (up to the cron interval)
  rather than synchronous.
- Every job handler needs its own idempotency key and a test that runs it
  twice.
