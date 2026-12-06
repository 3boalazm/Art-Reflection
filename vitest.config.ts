import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(dirname, "./src"),
      // `server-only`'s real package throws unconditionally outside Next's
      // own bundler (see src/lib/test/server-only-shim.ts for why) — stub
      // it out for tests, which still exercise the real client/server
      // module boundary via env.ts vs. env.public.ts, just not via this
      // package's own enforcement mechanism.
      "server-only": path.resolve(dirname, "./src/lib/test/server-only-shim.ts"),
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    // Integration tests (F-07) need a real Postgres connection and run
    // separately via `pnpm test:integration` (`vitest.integration.config.ts`).
    exclude: ["**/node_modules/**", "src/**/*.integration.test.ts"],
    passWithNoTests: true,
    env: {
      // `src/lib/env.ts` throws at import time if a required var is
      // missing (by design — fail at boot, not mid-request). Unit tests
      // that import it transitively (e.g. anything under `src/lib/storage`)
      // need something to parse; these are obviously-fake placeholders,
      // never a real connection string, matching 08 §13's own CI design
      // (a disposable Postgres container, not the real database).
      DATABASE_URL: "postgres://test:test@localhost:5432/test",
      DATABASE_URL_UNPOOLED: "postgres://test:test@localhost:5432/test",
      PAYLOAD_SECRET: "test-secret-not-used-for-anything-real",
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
      // Required since F-07 added CRON_SECRET to serverEnv's schema.
      CRON_SECRET: "test-secret-not-used-for-anything-real",
    },
  },
});
