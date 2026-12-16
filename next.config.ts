import withPayload from "@payloadcms/next/withPayload";
import createNextIntlPlugin from "next-intl/plugin";
import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// A deny-all baseline (08 §9's "web security" baseline, F-06): nothing this
// app has built yet asks a browser permission, so there is nothing to grant.
// Revisit per-feature once something does (e.g. the Studio's camera/AR
// explorations, if those ever land) — never widen this blind.
const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()";

// Applies to every route, including `/admin` and `/api` — none of these
// depend on what a specific page loads, unlike CSP below.
// No `preload` yet — 08 §9 says "HSTS (preload once stable)": preload gets
// this domain hard-coded into browsers' built-in HTTPS list, which is slow
// and hard to undo, so it waits until the production domain itself has
// been stable on HTTPS for a while, not until this header merely exists.
const BASELINE_SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
];

// Baseline, non-nonce CSP for the customer-facing locale pages only — not
// `/admin` (Payload's own admin bundle needs directives this hasn't been
// verified against) or `/api` (JSON responses, not HTML, don't execute
// anything a CSP would govern). Verified against what this app's one
// built page genuinely loads (F-05's Home page, `DESIGN.md`):
//   - `next/font/google` self-hosts font files at build time — no runtime
//     request to fonts.googleapis.com/fonts.gstatic.com, so no font-src
//     exception is needed for them.
//   - `images.remotePatterns` (`media.art-reflection.example`) is a
//     server-side fetch allowlist for `next/image`'s optimizer; the
//     browser's own `<img>` request goes to `/_next/image` on this origin,
//     so img-src needs only `'self'` (plus `data:` for inlined icons).
//   - There is no `sentry.client.config.ts` in this project — Sentry runs
//     server/edge-side only (`src/instrumentation.ts`) — so no client-side
//     request to a Sentry ingest host exists for connect-src to allow.
//   - Next.js's App Router streams RSC payload and hydration data through
//     inline `<script>` tags. A nonce-based CSP could drop `'unsafe-inline'`
//     for them, but a nonce has to be generated per request and this
//     `headers()` function only ever returns static strings — the nonce
//     would have to come from `src/proxy.ts` (middleware) instead, setting
//     both the `x-nonce` request header and this response header itself.
//     (The `[locale]` page turns out to render dynamically already — not
//     statically, despite `generateStaticParams` — verified in a real
//     `pnpm build`'s output: `app/(frontend)/[locale]/page.js`, no
//     prerendered `.html` file. So a per-request nonce is architecturally
//     possible here today.) Wiring that through proxy.ts is real, separate
//     work this story doesn't do — ADR 0010 and `src/lib/security/csp.ts`
//     hold a tested, ready-to-use nonce helper for whichever story does.
const FRONTEND_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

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
  headers: async () => [
    {
      source: "/:path*",
      headers: BASELINE_SECURITY_HEADERS,
    },
    {
      // Two sources, not one `/:locale/:path*` — that pattern's literal `/`
      // before `:path*` would not match the bare `/en` or `/ar` root itself.
      source: "/:locale(en|ar)",
      headers: [{ key: "Content-Security-Policy", value: FRONTEND_CSP }],
    },
    {
      source: "/:locale(en|ar)/:path*",
      headers: [{ key: "Content-Security-Policy", value: FRONTEND_CSP }],
    },
    {
      // The shop listing is the same for every visitor (no cookies, no cart),
      // but it renders dynamically because it reads searchParams, so every
      // request ran the function. Let Vercel's CDN keep each URL for an hour
      // and serve a stale copy for a day while it refreshes. Vercel's own
      // header, so Next's per-response Cache-Control does not override it.
      source: "/:locale(en|ar)/shop",
      headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=3600, stale-while-revalidate=86400" }],
    },
  ],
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
