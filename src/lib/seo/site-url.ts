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
 * Default social-card image: a dedicated 1200×630 JPEG derivative of the
 * "Nile at Dusk" artwork (center cover-crop via sharp, ~31 KB — the source
 * webp is 3.3 MB and must never be served as the card image, 02 §5).
 * Regenerate per artwork when catalog OG generation lands. Path only —
 * resolve it against `metadataBase` (or `getSiteUrl()`) at the call site.
 */
export const DEFAULT_OG_IMAGE_PATH = "/images/og/default.jpg";
/** The same artwork with the Arabic logo tile (Asset 11), for pages in Arabic. */
export const DEFAULT_OG_IMAGE_PATH_AR = "/images/og/default-ar.jpg";

export function defaultOgImagePath(locale: string): string {
  return locale === "ar" ? DEFAULT_OG_IMAGE_PATH_AR : DEFAULT_OG_IMAGE_PATH;
}
export const DEFAULT_OG_IMAGE_WIDTH = 1200;
export const DEFAULT_OG_IMAGE_HEIGHT = 630;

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
