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
    // Integration tests (F-07) need a real Postgres connection and run
    // separately via `pnpm test:integration` (`vitest.integration.config.ts`).
    exclude: ["**/node_modules/**", "src/**/*.integration.test.ts"],
    passWithNoTests: true,
  },
});
