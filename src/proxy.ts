import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";

import { routing } from "./i18n/routing";

const intlMiddleware = createMiddleware(routing);

function withNegotiationHeaders(response: NextResponse) {
  // The only response that depends on the cookie and the Accept-Language
  // header is the locale-negotiation redirect for an unprefixed path
  // (02 §4 item 1) — mark it private and uncacheable, and vary on both.
  if (response.headers.has("location")) {
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Vary", "Cookie, Accept-Language");
  }
  return response;
}

export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const lowerPathname = pathname.toLowerCase();

  if (lowerPathname !== pathname) {
    // Uppercase paths redirect to lowercase (02 §4 item 7). Resolve what
    // the lowercase path itself needs — locale negotiation included — so
    // an uppercase, unprefixed path gets one redirect straight to its
    // final `/{locale}/...` destination, not a 308 followed by a 307.
    const lowerUrl = new URL(lowerPathname + search, request.url);
    const lowerRequest = new NextRequest(lowerUrl, { headers: request.headers });
    const innerResponse = intlMiddleware(lowerRequest);
    const target = innerResponse.headers.get("location") ?? lowerUrl.toString();
    return withNegotiationHeaders(NextResponse.redirect(new URL(target, request.url), 308));
  }

  return withNegotiationHeaders(intlMiddleware(request));
}

export const config = {
  // Run on every customer page, but never on the Payload admin, its API,
  // Next internals or static files.
  matcher: ["/((?!admin|api|_next|.*\\..*).*)"],
};
