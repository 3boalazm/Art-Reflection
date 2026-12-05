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
});
