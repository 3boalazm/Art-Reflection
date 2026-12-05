#!/usr/bin/env node
/**
 * Vercel build entry point (`pnpm vercel-build`), with database-environment
 * isolation enforced before any migration can run.
 *
 * Why this exists (2026-12-05 review round 2): a Preview deployment must
 * never migrate the production database. Until Neon preview branches are
 * attached to the Vercel project (ADR 0008 open item), Preview environment
 * variables can point at the production database — and a PR preview that
 * runs `payload migrate` could apply its migrations to production before
 * the PR is merged.
 *
 * Rules, fail-closed:
 * - The deploy target comes from `VERCEL_ENV` (set by Vercel), falling back
 *   to `production` when `NODE_ENV=production` (local/CI production runs).
 * - `DATABASE_ENVIRONMENT` declares which database the configured
 *   connection strings point at. It must match the target when both are
 *   production/preview — a mismatch (e.g. preview target + production
 *   database) fails the build before anything runs.
 * - Migrations run only when the target is production, or when the target
 *   is preview AND `DATABASE_ENVIRONMENT=preview` is explicitly set (i.e.
 *   after Neon preview branches are attached and scoped per environment).
 *   A preview without that explicit marker builds without migrating.
 *
 * `--plan` prints the decision as JSON and exits without running anything
 * (CI asserts the decision table with it). A mismatched plan still exits 1.
 *
 * Owner setup required to enable preview migrations (ADR 0008 addendum):
 * attach the Neon–Vercel integration so each preview gets its own branch,
 * and set `DATABASE_ENVIRONMENT` per Vercel environment scope
 * (production → `production`, preview → `preview`).
 */
import { spawnSync } from "node:child_process";

const VALID_DATABASE_ENVIRONMENTS = ["production", "preview", "development"];

function resolveTarget(env) {
  if (env.VERCEL_ENV) return env.VERCEL_ENV;
  return env.NODE_ENV === "production" ? "production" : "development";
}

function resolvePlan(env) {
  const target = resolveTarget(env);
  const rawDatabaseEnvironment = env.DATABASE_ENVIRONMENT?.trim().toLowerCase();
  const databaseEnvironment = rawDatabaseEnvironment || null;

  if (databaseEnvironment && !VALID_DATABASE_ENVIRONMENTS.includes(databaseEnvironment)) {
    return {
      target,
      databaseEnvironment,
      migrate: false,
      error: `DATABASE_ENVIRONMENT must be one of ${VALID_DATABASE_ENVIRONMENTS.join(", ")} (got "${rawDatabaseEnvironment}")`,
    };
  }

  // Explicit mismatch between where we are deploying and which database the
  // connection strings point at: refuse before running anything.
  if (
    (target === "production" && databaseEnvironment === "preview") ||
    (target === "preview" && databaseEnvironment === "production")
  ) {
    return {
      target,
      databaseEnvironment,
      migrate: false,
      error:
        `Refusing to build: VERCEL_ENV=${target} but DATABASE_ENVIRONMENT=${databaseEnvironment}. ` +
        `The configured database connection strings do not belong to this deploy target. ` +
        `Fix the per-environment variables in Vercel (see ADR 0008 addendum) — a Preview must never migrate the production database.`,
    };
  }

  const migrate =
    target === "production" ||
    (target === "preview" && databaseEnvironment === "preview");

  return { target, databaseEnvironment, migrate };
}

function run(command, args, label) {
  console.log(`\n> ${label}: ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, {
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "production" },
    shell: process.platform === "win32",
  });
  if (result.error) {
    console.error(`Failed to start ${label}: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`${label} failed with exit code ${result.status}.`);
    process.exit(result.status ?? 1);
  }
}

const plan = resolvePlan(process.env);

if (process.argv.includes("--plan")) {
  console.log(JSON.stringify(plan));
  process.exit(plan.error ? 1 : 0);
}

if (plan.error) {
  console.error(`\n${plan.error}\n`);
  process.exit(1);
}

console.log(
  `vercel-build: target=${plan.target} databaseEnvironment=${plan.databaseEnvironment ?? "(unset)"} migrate=${plan.migrate}`,
);

if (plan.migrate) {
  // NODE_ENV=production is set by run() above: Payload then selects its
  // production conditions and never attempts a dev schema push. With
  // `push: false` in payload.config.ts no dev push can happen anyway;
  // both together keep the historical batch=-1 trap from recreating.
  run("pnpm", ["exec", "payload", "migrate"], "payload migrate");
} else {
  console.warn(
    "Skipping migrations: this deploy target is not cleared to migrate its configured database (see ADR 0008 addendum).",
  );
}

run("pnpm", ["build"], "next build");
