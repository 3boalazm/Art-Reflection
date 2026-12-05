/**
 * The canonical public origin used for metadataBase, canonicals, hreflang,
 * Open Graph URLs, sitemaps and JSON-LD (02 §5, CNT-08).
 *
 * This reads `NEXT_PUBLIC_SITE_URL` directly instead of going through
 * `publicEnv` (`src/lib/env.ts`) on purpose: `publicEnv` throws at import
 * time when the variable is missing, and metadata generation must never be
 * able to fail a build or a preview deploy over a missing cosmetic URL.
 * The production value is the vercel.app host until a custom domain exists
 * (ADR 0008), so falling back to it is the correct canonical host, never a
 * preview URL.
 */

const FALLBACK_SITE_URL = "https://art-reflection.vercel.app";

export const SITE_NAME = "ART Reflection";

/**
 * Interim social-card image: an existing collection piece until generated
 * 1200×630 OG images land with the catalog (02 §5). Path only — resolve it
 * against `metadataBase` (or `getSiteUrl()`) at the call site.
 */
export const DEFAULT_OG_IMAGE_PATH = "/images/art/nile-at-dusk.webp";

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) {
    return FALLBACK_SITE_URL;
  }
  try {
    // Normalized: no trailing slash, so `${getSiteUrl()}/en` never doubles up.
    return new URL(raw).origin;
  } catch {
    return FALLBACK_SITE_URL;
  }
}
