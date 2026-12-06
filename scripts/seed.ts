import { getPayload, type Payload } from "payload";

import config from "@payload-config";
import { seedCatalog } from "@/lib/catalog/seed/service";
import { serverEnv } from "@/lib/env";

/**
 * Idempotent development seed (F-04, 06 §16). Running it twice leaves the
 * database unchanged: every row is matched by a natural key (email, code,
 * slug) and written only when it is missing or differs.
 *
 *   pnpm db:seed                               owner account + preview catalog
 *   pnpm tsx scripts/seed.ts --catalog-only    preview catalog only (CI has no SEED_OWNER_PASSWORD)
 *
 * What it loads is the PREVIEW catalog: sample works and placeholder prices
 * and delivery fees (`src/lib/catalog/seed-catalog.ts`,
 * `src/lib/pricing/seed-reference.ts`, `src/lib/shipping/seed-zones.ts`).
 * That does not reach production unless the owner asks for it by hand, so the
 * script refuses to run there, before it opens a database connection, except
 * with the explicit `--allow-production=<host>` described at `productionOverride`.
 *
 * It logs counts only, never row contents.
 */

const OWNER_EMAIL = "owner@art-reflection.local";
const CATALOG_ONLY = process.argv.includes("--catalog-only");

const normalizeHost = (host: string): string =>
  host
    .trim()
    .toLowerCase()
    .replace(/-pooler(?=\.)/, "");

function hostOf(connectionString: string): string | null {
  try {
    return normalizeHost(new URL(connectionString).hostname);
  } catch {
    return null;
  }
}

/**
 * Why this run must not happen, or null when it may. Three independent
 * signals, any one of which is enough: the deploy target, the declared
 * database, and the actual endpoint (the same host comparison
 * `scripts/vercel-build.mjs` and `src/lib/env.ts` make), because a local
 * `.env` can point at production without declaring it.
 */
function productionRefusal(): string | null {
  // `VERCEL_ENV` is set by the platform and is not part of `serverEnv`'s schema; env.ts reads it the same way.
  if (process.env.VERCEL_ENV === "production") {
    return "VERCEL_ENV is production";
  }
  if (serverEnv.DATABASE_ENVIRONMENT === "production") {
    return "DATABASE_ENVIRONMENT is production";
  }
  const productionHost = serverEnv.NEON_PRODUCTION_HOST ? normalizeHost(serverEnv.NEON_PRODUCTION_HOST) : null;
  if (
    productionHost &&
    (hostOf(serverEnv.DATABASE_URL) === productionHost || hostOf(serverEnv.DATABASE_URL_UNPOOLED) === productionHost)
  ) {
    return "the database URL points at NEON_PRODUCTION_HOST";
  }
  return null;
}

async function seedOwner(payload: Payload): Promise<void> {
  const password = serverEnv.SEED_OWNER_PASSWORD;
  if (!password) {
    throw new Error(
      "db:seed: SEED_OWNER_PASSWORD is not set. Set it (e.g. in .env.local) to seed the " +
        "local-dev owner account — the password is never hardcoded. " +
        "To load only the preview catalog, pass --catalog-only.",
    );
  }

  const existing = await payload.find({
    collection: "staff",
    limit: 1,
    where: { email: { equals: OWNER_EMAIL } },
  });

  const owner = existing.docs.at(0);
  if (owner) {
    await payload.update({
      id: owner.id,
      collection: "staff",
      data: { password },
    });
    console.log(`db:seed: local-dev owner account already exists (${OWNER_EMAIL}) — password refreshed, nothing duplicated.`);
  } else {
    await payload.create({
      collection: "staff",
      data: { email: OWNER_EMAIL, password },
    });
    console.log(`db:seed: created local-dev owner account (${OWNER_EMAIL}).`);
  }
}

/**
 * The one way to load the preview catalog into the production database: the
 * owner decides to open the store on the sample catalog (works, placeholder
 * prices, unpriced delivery, orders recorded as requests, all labelled as such
 * in the storefront) and runs this by hand, once.
 *
 *   pnpm tsx scripts/seed.ts --catalog-only --allow-production=<production endpoint host>
 *
 * The flag must name the host the database URL really points at, so a stale
 * `.env` cannot hit production by accident. It never works from a platform
 * build or CI (a deploy must not rewrite production data), and it only
 * clears the production refusal: `--catalog-only` is still required, so the
 * local-dev owner account is never created there.
 */
function productionOverride(): string | null {
  const flag = process.argv.find((arg) => arg.startsWith("--allow-production="));
  if (!flag) {
    return null;
  }
  if (process.env.VERCEL_DEPLOYMENT_ID || process.env.CI) {
    throw new Error("db:seed: --allow-production is refused on a platform build or in CI; run it by hand.");
  }
  if (!CATALOG_ONLY) {
    throw new Error("db:seed: --allow-production needs --catalog-only: the owner account is never created in production.");
  }
  const named = normalizeHost(flag.slice("--allow-production=".length));
  const actual = hostOf(serverEnv.DATABASE_URL_UNPOOLED);
  if (!named || named !== actual) {
    throw new Error(
      `db:seed: --allow-production names "${named || "(empty)"}" but the database URL points at "${actual ?? "unparsable"}"; nothing was written.`,
    );
  }
  return named;
}

async function main(): Promise<void> {
  const refusal = productionRefusal();
  if (refusal) {
    const confirmedHost = productionOverride();
    if (!confirmedHost) {
      throw new Error(
        `db:seed: refusing to run because ${refusal}. This script loads the preview catalog ` +
          "(sample works, placeholder prices and delivery fees), which is only written to production " +
          "by hand, with --catalog-only --allow-production=<host>.",
      );
    }
    console.log(`db:seed: loading the preview catalog into ${confirmedHost}, confirmed by --allow-production.`);
  }

  const payload = await getPayload({ config });
  try {
    if (!CATALOG_ONLY) {
      await seedOwner(payload);
    }

    const report = await seedCatalog(payload);
    const { storeSettings, ...collections } = report;
    for (const [collection, counts] of Object.entries(collections)) {
      console.log(
        `db:seed: ${collection}: ${counts.created} created, ${counts.updated} updated, ${counts.unchanged} unchanged.`,
      );
    }
    console.log(
      storeSettings === "set"
        ? "db:seed: store-settings: mode set to preview."
        : "db:seed: store-settings: already saved, left as it is.",
    );
  } finally {
    await payload.destroy();
  }
}

main().then(
  () => {
    process.exit(0);
  },
  (error: unknown) => {
    // The message only: these errors are written here or by Payload, and neither includes a connection string.
    console.error(error instanceof Error ? error.message : "db:seed: failed.");
    process.exit(1);
  },
);
