#!/usr/bin/env node
/**
 * Vercel build entry point (`pnpm vercel-build`), with database-environment
 * isolation enforced before any migration can run.
 *
 * Rule (ADR 0008 addenda): no preview may modify production, and no
 * migration may touch a real database unless it belongs to an approved
 * release. A declared environment name alone is not proof — so migrations
 * require BOTH a matching declaration AND a verified endpoint identity:
 *
 *   target      DATABASE_ENVIRONMENT   NEON_PRODUCTION_HOST   result
 *   ----------  ---------------------  ---------------------  ----------------
 *   production  production             set, unpooled matches  migrate
 *   production  anything else/unset    any                    FAIL
 *   production  production             unset / mismatch       FAIL
 *   preview     preview                set, hosts != prod     migrate (own branch)
 *   preview     preview                unset (cannot verify)  FAIL
 *   preview     production/development any                    FAIL
 *   preview     unset                  unset                  build, skip migrate
 *   preview     unset                  set, hosts == prod     FAIL (known prod DB)
 *   preview     unset                  set, hosts != prod     build, skip migrate
 *   development development            unset, or hosts != prod migrate
 *   development production/preview     any                    FAIL
 *   development unset                  any                    FAIL
 *
 * `NEON_PRODUCTION_HOST` is the production branch's *unpooled* hostname
 * (e.g. `ep-xxx.eu-central-1.aws.neon.tech`), set in both the Production
 * and Preview Vercel scopes. It is a hostname, not a secret. Pooled hosts
 * (`ep-xxx-pooler.…`) are normalized by stripping `-pooler` before
 * comparison, so pooled and unpooled strings for the same endpoint match.
 *
 * The preview+unset row is the one deliberate exception: Vercel creates
 * preview deployments automatically for every PR, so until the owner sets
 * the scope variables the preview builds without migrating (safe) instead
 * of failing every PR. It is NOT full runtime isolation — the app runtime
 * guard in `src/lib/env.ts` covers the boot-time side once
 * `NEON_PRODUCTION_HOST` is known.
 *
 * A preview that is cleared to migrate (its own Neon branch) also loads the
 * sample catalog (`scripts/seed.ts --catalog-only`, idempotent), so Preview
 * pages show works. A deploy never seeds production: the seed refuses there as well (ADR 0008 addendum 5).
 *
 * `--plan` prints the decision as JSON and exits without running anything
 * (exit 1 when the decision is FAIL). CI asserts this table.
 */
import { spawnSync } from "node:child_process";

const VALID_DATABASE_ENVIRONMENTS = ["production", "preview", "development"];

function normalizeHost(host) {
  if (!host) return null;
  return host.trim().toLowerCase().replace(/-pooler(?=\.)/, "");
}

function hostOf(connectionString) {
  if (!connectionString) return null;
  try {
    return normalizeHost(new URL(connectionString).hostname);
  } catch {
    return null;
  }
}

function resolveTarget(env) {
  if (env.VERCEL_ENV) return env.VERCEL_ENV;
  return env.NODE_ENV === "production" ? "production" : "development";
}

function resolvePlan(env) {
  const target = resolveTarget(env);
  const rawDatabaseEnvironment = env.DATABASE_ENVIRONMENT?.trim().toLowerCase();
  const databaseEnvironment = rawDatabaseEnvironment || null;
  const productionHost = normalizeHost(env.NEON_PRODUCTION_HOST);
  const pooledHost = hostOf(env.DATABASE_URL);
  const unpooledHost = hostOf(env.DATABASE_URL_UNPOOLED);
  const hosts = { pooled: pooledHost, unpooled: unpooledHost, productionHost };

  const fail = (error) => ({ target, databaseEnvironment, migrate: false, hosts, error });

  if (databaseEnvironment && !VALID_DATABASE_ENVIRONMENTS.includes(databaseEnvironment)) {
    return fail(
      `DATABASE_ENVIRONMENT must be one of ${VALID_DATABASE_ENVIRONMENTS.join(", ")} (got "${rawDatabaseEnvironment}")`,
    );
  }

  const usesProductionDatabase =
    productionHost !== null && (pooledHost === productionHost || unpooledHost === productionHost);

  // Known-bad endpoint identity, whatever the declaration says.
  if (target === "preview" && usesProductionDatabase) {
    return fail(
      "Refusing to build: this Preview is configured with the production database host " +
        `(${productionHost}). A Preview must never use production credentials, not only for ` +
        "migrations but at runtime. Point Preview at its own Neon branch (ADR 0008 addendum).",
    );
  }
  if (target === "development" && usesProductionDatabase) {
    return fail(
      "Refusing to build: this development run is configured with the production database " +
        `host (${productionHost}). Point DATABASE_URL at a development database.`,
    );
  }

  if (target === "production") {
    if (databaseEnvironment !== "production") {
      return fail(
        `Refusing to migrate: production requires DATABASE_ENVIRONMENT=production explicitly ` +
          `(got ${databaseEnvironment ?? "unset"}). Set it in the Production Vercel scope.`,
      );
    }
    if (!productionHost) {
      return fail(
        "Refusing to migrate: NEON_PRODUCTION_HOST is not set, so the unpooled endpoint " +
          "identity cannot be verified. Set it (production unpooled hostname) in the Production scope.",
      );
    }
    if (!unpooledHost || unpooledHost !== productionHost) {
      return fail(
        `Refusing to migrate: DATABASE_URL_UNPOOLED host (${unpooledHost ?? "unparsable"}) does not ` +
          `match NEON_PRODUCTION_HOST (${productionHost}).`,
      );
    }
    return { target, databaseEnvironment, migrate: true, hosts };
  }

  if (target === "preview") {
    if (databaseEnvironment === null) {
      // Temporary tolerated state (see header): build, do not migrate.
      return {
        target,
        databaseEnvironment,
        migrate: false,
        hosts,
        warning:
          "Preview database identity is undeclared (DATABASE_ENVIRONMENT unset): building " +
          "without migrating. This is NOT full isolation — set DATABASE_ENVIRONMENT=preview " +
          "with Neon preview branches attached (ADR 0008 addendum).",
      };
    }
    if (databaseEnvironment !== "preview") {
      return fail(
        `Refusing to build: preview target with DATABASE_ENVIRONMENT=${databaseEnvironment}. ` +
          "A Preview may only migrate its own preview database.",
      );
    }
    if (!productionHost) {
      return fail(
        "Refusing to migrate: NEON_PRODUCTION_HOST is not set in the Preview scope, so the " +
          "preview endpoint cannot be verified as different from production.",
      );
    }
    // usesProductionDatabase already failed above; reaching here proves both
    // configured hosts differ from production. A preview database is a
    // sample-data database: it gets the preview catalog after migrating so
    // the pages have works to show. Never production (the seed script also
    // refuses there, independently).
    return { target, databaseEnvironment, migrate: true, seedPreviewCatalog: true, hosts };
  }

  // development target (local deliberate runs of vercel-build)
  if (databaseEnvironment === "production" || databaseEnvironment === "preview") {
    return fail(
      `Refusing to migrate: development target with DATABASE_ENVIRONMENT=${databaseEnvironment}. ` +
        "Local runs may only migrate a development database.",
    );
  }
  if (databaseEnvironment === null) {
    return fail(
      "Refusing to migrate: development requires DATABASE_ENVIRONMENT=development explicitly " +
        "(set it in your local .env).",
    );
  }
  return { target, databaseEnvironment, migrate: true, hosts };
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
if (plan.warning) {
  console.warn(`WARNING: ${plan.warning}`);
}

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

if (plan.seedPreviewCatalog) {
  // Idempotent: rows are matched by natural key, so every preview build is a no-op after the first.
  run("pnpm", ["exec", "tsx", "scripts/seed.ts", "--catalog-only"], "seed preview catalog");
}

run("pnpm", ["build"], "next build");
