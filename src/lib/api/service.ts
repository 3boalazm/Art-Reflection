import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";

import { logger } from "@/lib/observability/logger";
import { resolveRequestId, runWithRequestId } from "@/lib/observability/request-context";
import { checkRateLimit } from "@/lib/rate-limit/service";
import type { RateLimitPreset } from "@/lib/rate-limit/presets";
import { checkOrigin } from "@/lib/security/origin-check";

import { API_ERROR_STATUS, ApiError, toProblem, type ApiErrorCode, type FieldError } from "./errors";

/**
 * The one wrapper every `/api` handler goes through (08 §4 "One wrapper"):
 * request id, same-origin check on writes, rate limit, body size cap, Zod
 * parsing and error mapping. Handlers below it only say what they do.
 */

const MAX_BODY_BYTES = 64 * 1024;
const PRIVATE_NO_STORE = { "Cache-Control": "private, no-store" };

export function problem(code: ApiErrorCode, requestId: string, extra: Record<string, unknown> = {}): NextResponse {
  return NextResponse.json(
    { status: API_ERROR_STATUS[code], code, requestId, ...extra },
    { status: API_ERROR_STATUS[code], headers: { ...PRIVATE_NO_STORE, "Content-Type": "application/problem+json" } },
  );
}

export function json<T>(body: T, init: { status?: number } = {}): NextResponse {
  return NextResponse.json(body, { status: init.status ?? 200, headers: PRIVATE_NO_STORE });
}

function clientIp(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

function zodFields(error: z.ZodError): FieldError[] {
  const seen = new Map<string, string>();
  for (const issue of error.issues) {
    const field = issue.path.join(".") || "_";
    if (!seen.has(field)) {
      const code = /^[A-Z_]+$/.test(issue.message)
        ? issue.message
        : issue.code === "unrecognized_keys"
          ? "UNKNOWN_FIELD"
          : "INVALID_FORMAT";
      seen.set(field, code);
    }
  }
  return Array.from(seen, ([field, code]) => ({ field, code }));
}

export interface RouteOptions<Schema extends z.ZodType | undefined> {
  /** Parsed from the JSON body. Schemas are strict: an unknown field (a price, a total) is a 422. */
  body?: Schema;
  rateLimit?: RateLimitPreset;
}

type Handler<Schema extends z.ZodType | undefined, Params> = (context: {
  request: NextRequest;
  params: Params;
  body: Schema extends z.ZodType ? z.infer<Schema> : undefined;
  requestId: string;
}) => Promise<NextResponse>;

export function route<Schema extends z.ZodType | undefined = undefined, Params = Record<string, never>>(
  options: RouteOptions<Schema>,
  handler: Handler<Schema, Params>,
) {
  return async (request: NextRequest, context: { params: Promise<Params> }): Promise<NextResponse> => {
    const requestId = resolveRequestId(request.headers.get("x-request-id"));

    return runWithRequestId(requestId, async () => {
      try {
        const isWrite = request.method !== "GET" && request.method !== "HEAD";

        if (isWrite) {
          // Same-origin only: the cart and order cookies must not be usable from another site.
          // Compared with the request's own origin, so it holds on any deployment URL.
          const origin = checkOrigin(
            { origin: request.headers.get("origin"), referer: request.headers.get("referer") },
            request.nextUrl.origin,
          );
          if (!origin.allowed) {
            return problem("FORBIDDEN_ORIGIN", requestId);
          }
        }

        if (options.rateLimit) {
          const decision = await checkRateLimit(options.rateLimit, clientIp(request));
          if (!decision.allowed) {
            const retryAfter = Math.max(Math.ceil((decision.resetAt - Date.now()) / 1000), 1);
            const response = problem("RATE_LIMITED", requestId);
            response.headers.set("Retry-After", String(retryAfter));
            return response;
          }
        }

        let body: unknown;
        if (options.body) {
          const raw = await request.text();
          if (raw.length > MAX_BODY_BYTES) {
            return problem("PAYLOAD_TOO_LARGE", requestId);
          }
          let parsedJson: unknown;
          try {
            parsedJson = JSON.parse(raw);
          } catch {
            return problem("BAD_REQUEST", requestId);
          }
          const parsed = options.body.safeParse(parsedJson);
          if (!parsed.success) {
            return problem("VALIDATION_FAILED", requestId, { errors: zodFields(parsed.error) });
          }
          body = parsed.data;
        }

        return await handler({
          request,
          params: await context.params,
          body: body as Schema extends z.ZodType ? z.infer<Schema> : undefined,
          requestId,
        });
      } catch (error) {
        if (error instanceof ApiError) {
          const body = toProblem(error, requestId);
          return NextResponse.json(body, {
            status: body.status,
            headers: { ...PRIVATE_NO_STORE, "Content-Type": "application/problem+json" },
          });
        }
        // Never the request body: it can hold a name, a phone and an address (CLAUDE.md).
        logger.error(
          { requestId, route: request.nextUrl.pathname, method: request.method, err: error },
          "unhandled api error",
        );
        return problem("INTERNAL", requestId);
      }
    });
  };
}
