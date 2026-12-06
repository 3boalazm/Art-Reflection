import { z } from "zod";

/**
 * Validated PUBLIC environment access — the only `src/lib/env*` module safe
 * to import from client code (`"use client"` files, `instrumentation-client.ts`).
 *
 * `src/lib/env.ts` carries `import "server-only"` and unconditionally parses
 * every server secret at module load, so importing it from the client would
 * fail the build loudly (good) — but means it cannot also hold the client-safe
 * export, and this module must not import anything from it either: any import
 * from `env.ts`, even a single named export, still runs that whole module
 * (ES modules execute top to bottom regardless of which export is used),
 * which would pull `server-only`'s guard — and the server-secret parsing it
 * guards — straight back into this client-safe module. `parseOrThrow` is
 * therefore duplicated here rather than shared.
 *
 * Values are read as literal `process.env.NEXT_PUBLIC_X` expressions so
 * Next.js can statically inline them into the client bundle at build time
 * (08 §13) — the same convention `env.ts` used before this split.
 */

function parseOrThrow<T extends z.ZodTypeAny>(schema: T, data: unknown, label: string): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`).join("\n");
    throw new Error(`Invalid ${label} environment variables:\n${issues}`);
  }
  return result.data;
}

const publicSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().min(1, "NEXT_PUBLIC_SITE_URL is required"),
  NEXT_PUBLIC_MEDIA_URL: z.string().optional(),
  NEXT_PUBLIC_SENTRY_DSN: z.string().optional(),
  NEXT_PUBLIC_POSTHOG_KEY: z.string().optional(),
  NEXT_PUBLIC_POSTHOG_HOST: z.string().optional(),
  NEXT_PUBLIC_GA_ID: z.string().optional(),
  NEXT_PUBLIC_META_PIXEL_ID: z.string().optional(),
});

export const publicEnv = parseOrThrow(
  publicSchema,
  {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_MEDIA_URL: process.env.NEXT_PUBLIC_MEDIA_URL,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    NEXT_PUBLIC_POSTHOG_HOST: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    NEXT_PUBLIC_GA_ID: process.env.NEXT_PUBLIC_GA_ID,
    NEXT_PUBLIC_META_PIXEL_ID: process.env.NEXT_PUBLIC_META_PIXEL_ID,
  },
  "public",
);
