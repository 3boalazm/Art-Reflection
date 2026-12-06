import { z } from "zod";

/**
 * Validated SERVER environment access. Import this instead of `process.env`
 * anywhere in server-only code. A missing required variable throws at module
 * load time, which fails the build/boot rather than a later request (08 §13,
 * F-01).
 *
 * Never import this from client code (a `"use client"` file or
 * `instrumentation-client.ts`): this module unconditionally parses every
 * server secret (`DATABASE_URL`, `PAYLOAD_SECRET`, `CRON_SECRET`, ...) the
 * moment it loads, and that parse throws in a browser, where none of those
 * variables exist. That is exactly what happened before this file split:
 * `src/instrumentation-client.ts` imported `publicEnv` from this same module
 * to reach `NEXT_PUBLIC_SENTRY_DSN`, which pulled this whole module,
 * serverEnv included, into the client bundle and crashed on every page load
 * (silently, since server-rendered HTML was unaffected; only client
 * hydration broke, visible as dead interactive components like the mobile
 * nav toggle and the marquee pause button). Client code that needs a
 * `NEXT_PUBLIC_*` value reads `src/lib/env.public.ts` instead.
 *
 * This deliberately does not carry an `import "server-only"` guard: several
 * legitimate scripts (`scripts/seed.ts`, `payload migrate` via
 * `scripts/vercel-build.mjs`) import `serverEnv` directly under plain
 * `tsx`/Node, outside Next's own bundler — the only place that sets the
 * `react-server` export condition `server-only`'s guard depends on. Without
 * it, the package throws unconditionally even in these legitimate server
 * contexts (confirmed: it broke `payload migrate` in CI).
 */

const serverSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  // Database and Payload — required: the app cannot boot without these.
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DATABASE_URL_UNPOOLED: z.string().min(1, "DATABASE_URL_UNPOOLED is required"),
  PAYLOAD_SECRET: z.string().min(1, "PAYLOAD_SECRET is required"),

  // Which database the connection strings above point at. Set per Vercel
  // environment scope (production/preview) so scripts/vercel-build.mjs can
  // refuse to migrate when a Preview's strings point at production (ADR
  // 0008 addendum). Optional at app boot — the build script is the
  // enforcement point, and local development may omit it.
  DATABASE_ENVIRONMENT: z.enum(["production", "preview", "development"]).optional(),

  // The production branch's unpooled Neon hostname (not a secret), set in
  // both Production and Preview scopes so boot-time and build-time guards
  // can verify actual endpoint identity, not just the declared name above.
  NEON_PRODUCTION_HOST: z.string().optional(),

  // Storage (Cloudflare R2) — wired up when uploads land; optional until then.
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_PUBLIC_BUCKET: z.string().optional(),
  R2_PRIVATE_BUCKET: z.string().optional(),

  // Payments and shipping — wired up in E07 (checkout).
  PAYMOB_SECRET_KEY: z.string().optional(),
  PAYMOB_PUBLIC_KEY: z.string().optional(),
  PAYMOB_HMAC_SECRET: z.string().optional(),
  PAYMOB_INTEGRATION_CARD: z.string().optional(),
  PAYMOB_INTEGRATION_WALLET: z.string().optional(),
  COURIER_API_KEY: z.string().optional(),
  COURIER_WEBHOOK_SECRET: z.string().optional(),

  // Email, auth and platform — wired up in E08 (accounts) and E07 (checkout).
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  BETTER_AUTH_SECRET: z.string().optional(),
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),

  // Required from F-07: every `/api/cron/*` route checks this bearer token.
  CRON_SECRET: z.string().min(1, "CRON_SECRET is required"),

  // Monitoring and analytics — connected in F-03.
  SENTRY_DSN: z.string().optional(),
  META_CAPI_TOKEN: z.string().optional(),

  // Where the catalog, carts and orders are stored. `payload` (the default)
  // is the real database. `memory` serves the preview catalog from the seed
  // modules and keeps carts and orders in process memory: for local
  // development and the end-to-end suite on a machine with no disposable
  // Postgres. Refused in a production deployment below.
  DATA_BACKEND: z.enum(["payload", "memory"]).default("payload"),

  // Dev tooling — used only by `scripts/seed.ts` (F-04).
  SEED_OWNER_PASSWORD: z.string().optional(),

  // P2 — not used in P1.
  ANTHROPIC_API_KEY: z.string().optional(),
  WHATSAPP_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_APP_SECRET: z.string().optional(),
}).superRefine((values, ctx) => {
  // Runtime database isolation (ADR 0008 addendum 3): the build script
  // gates migrations, but a Preview whose connection strings point at the
  // production endpoint would still READ/WRITE production at runtime.
  // When the production host is known, refuse to boot in that state.
  // Missing NEON_PRODUCTION_HOST cannot be verified against — only
  // positive mismatches fail, so local/CI databases are unaffected.
  const normalizeHost = (host: string) =>
    host.trim().toLowerCase().replace(/-pooler(?=\.)/, "");
  const hostOf = (connectionString: string): string | null => {
    try {
      return normalizeHost(new URL(connectionString).hostname);
    } catch {
      return null;
    }
  };

  const productionHost = values.NEON_PRODUCTION_HOST
    ? normalizeHost(values.NEON_PRODUCTION_HOST)
    : null;
  if (productionHost) {
    const usesProductionDatabase =
      hostOf(values.DATABASE_URL) === productionHost ||
      hostOf(values.DATABASE_URL_UNPOOLED) === productionHost;
    if (process.env.VERCEL_ENV === "preview" && usesProductionDatabase) {
      ctx.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message:
          "Preview runtime is configured with the production database host " +
          `(${productionHost}). Point Preview at its own Neon branch — a Preview must ` +
          "never use production credentials (ADR 0008 addendum).",
      });
    }
  }

  // Process memory is not a store: on serverless it differs per instance
  // and vanishes on every cold start. It must never back a real deployment.
  if (values.DATA_BACKEND === "memory" && process.env.VERCEL_ENV === "production") {
    ctx.addIssue({
      code: "custom",
      path: ["DATA_BACKEND"],
      message: "DATA_BACKEND=memory is for local development and tests only; production must use the database.",
    });
  }

  if (
    process.env.VERCEL_ENV === "production" &&
    values.DATABASE_ENVIRONMENT &&
    values.DATABASE_ENVIRONMENT !== "production"
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["DATABASE_ENVIRONMENT"],
      message: `Production runtime declared DATABASE_ENVIRONMENT=${values.DATABASE_ENVIRONMENT}; expected "production".`,
    });
  }
});

function parseOrThrow<T extends z.ZodTypeAny>(schema: T, data: unknown, label: string): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`).join("\n");
    throw new Error(`Invalid ${label} environment variables:\n${issues}`);
  }
  return result.data;
}

export const serverEnv = parseOrThrow(serverSchema, process.env, "server");
