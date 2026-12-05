import withPayload from "@payloadcms/next/withPayload";
import createNextIntlPlugin from "next-intl/plugin";
import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "media.art-reflection.example",
      },
    ],
  },
};

export default withSentryConfig(withPayload(withNextIntl(nextConfig), { devBundleServerPackages: false }), {
  // org/project/authToken/url read from SENTRY_ORG/SENTRY_PROJECT/SENTRY_AUTH_TOKEN/SENTRY_URL.
  // The plugin only uploads source maps when all three are present (CI only), so a build with
  // none of them set — every build until the owner adds them — still succeeds (F-03, ADR 0008).
  silent: true,
  // F-07: automatically creates a Sentry cron monitor and checks in/out
  // around any route listed in `vercel.json`'s `crons`, matched by path and
  // detected via the `vercel-cron` user-agent header — no manual
  // `Sentry.captureCheckIn` call needed in the route itself. Only activates
  // when `process.env.VERCEL` is set, so it's a no-op locally and in CI
  // (verified in `@sentry/nextjs/build/esm/config/withSentryConfig/getFinalConfigObjectUtils.js`).
  _experimental: {
    vercelCronsMonitoring: true,
  },
});
