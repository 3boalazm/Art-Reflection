import * as Sentry from "@sentry/nextjs";
import { publicEnv } from "@/lib/env.public";

/**
 * No-ops safely when NEXT_PUBLIC_SENTRY_DSN is unset, so this is safe to ship
 * even while the owner confirms whether the existing value is real (F-03,
 * ADR 0008). dataCollection narrows Sentry's wide-open defaults to nothing
 * that could carry tokens, PII or payment data (CLAUDE.md: never log those).
 */
Sentry.init({
  dsn: publicEnv.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 1,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    stackFrameVariables: false,
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
