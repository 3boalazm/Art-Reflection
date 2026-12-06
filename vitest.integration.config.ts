import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Separate from `vitest.config.ts` (jsdom, no database) because these tests
 * need a real Postgres connection and Payload's Node-only APIs (08 §13/§14:
 * "unit + integration (PostgreSQL service)"). Run with `pnpm test:integration`
 * against a disposable database — never the shared development database.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(dirname, "./src"),
      "@payload-config": path.resolve(dirname, "./payload.config.ts"),
      // See vitest.config.ts: the real `server-only` package throws
      // unconditionally outside Next's own bundler.
      "server-only": path.resolve(dirname, "./src/lib/test/server-only-shim.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.integration.test.ts"],
    passWithNoTests: true,
    testTimeout: 30_000,
  },
});
