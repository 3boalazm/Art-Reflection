import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Runtime database-isolation guard in `src/lib/env.ts` (ADR 0008 addendum
 * 3): a Preview must never boot against the production Neon endpoint, even
 * though it may build without migrating. The module parses env at import
 * time, so each case resets modules and re-imports with controlled env.
 */

const PROD_HOST = "ep-prod-123.eu-central-1.aws.neon.tech";
const PROD_POOLED_HOST = "ep-prod-123-pooler.eu-central-1.aws.neon.tech";
const PREVIEW_HOST = "ep-preview-456.eu-central-1.aws.neon.tech";

const BASE_ENV: Record<string, string> = {
  DATABASE_URL: `postgresql://user:pass@${PREVIEW_HOST}/art`,
  DATABASE_URL_UNPOOLED: `postgresql://user:pass@${PREVIEW_HOST}/art`,
  PAYLOAD_SECRET: "test-secret",
  CRON_SECRET: "test-cron-secret",
  NEXT_PUBLIC_SITE_URL: "https://art-reflection.example.com",
  NEON_PRODUCTION_HOST: PROD_HOST,
};

let savedEnv: NodeJS.ProcessEnv;

beforeEach(() => {
  savedEnv = { ...process.env };
  vi.resetModules();
  for (const key of Object.keys(process.env)) {
    delete process.env[key];
  }
  Object.assign(process.env, BASE_ENV);
});

afterEach(() => {
  process.env = savedEnv;
  vi.resetModules();
});

async function importEnv() {
  return import("./env");
}

describe("runtime database isolation", () => {
  it("boots a preview on its own branch host", async () => {
    process.env.VERCEL_ENV = "preview";
    const { serverEnv } = await importEnv();
    expect(serverEnv.DATABASE_URL).toContain(PREVIEW_HOST);
  });

  it("refuses a preview configured with the production pooled host", async () => {
    process.env.VERCEL_ENV = "preview";
    process.env.DATABASE_URL = `postgresql://user:pass@${PROD_POOLED_HOST}/art`;
    await expect(importEnv()).rejects.toThrow(/Preview runtime is configured with the production/);
  });

  it("refuses a preview configured with the production unpooled host", async () => {
    process.env.VERCEL_ENV = "preview";
    process.env.DATABASE_URL_UNPOOLED = `postgresql://user:pass@${PROD_HOST}/art`;
    await expect(importEnv()).rejects.toThrow(/Preview runtime is configured with the production/);
  });

  it("boots production declared as production on the production host", async () => {
    process.env.VERCEL_ENV = "production";
    process.env.DATABASE_ENVIRONMENT = "production";
    process.env.DATABASE_URL = `postgresql://user:pass@${PROD_POOLED_HOST}/art`;
    process.env.DATABASE_URL_UNPOOLED = `postgresql://user:pass@${PROD_HOST}/art`;
    const { serverEnv } = await importEnv();
    expect(serverEnv.DATABASE_ENVIRONMENT).toBe("production");
  });

  it("refuses production declared as a non-production database", async () => {
    process.env.VERCEL_ENV = "production";
    process.env.DATABASE_ENVIRONMENT = "preview";
    await expect(importEnv()).rejects.toThrow(/Production runtime declared/);
  });

  it("does not block local databases when no production host is known", async () => {
    delete process.env.NEON_PRODUCTION_HOST;
    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/art";
    process.env.DATABASE_URL_UNPOOLED = "postgresql://user:pass@localhost:5432/art";
    const { serverEnv } = await importEnv();
    expect(serverEnv.DATABASE_URL).toContain("localhost");
  });
});
