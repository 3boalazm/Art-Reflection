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
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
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
    },
  },
});
