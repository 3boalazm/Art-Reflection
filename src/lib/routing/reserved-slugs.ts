/**
 * Slugs a catalog item can never take (02 §4 item 3), because each already
 * names a live route segment (`/shop/mood/{mood}`, `/studio/wall`, and so
 * on). No catalog exists yet to enforce this against — CAT-01 is where a
 * publish check calls `isReservedSlug` before accepting a slug.
 */
export const RESERVED_SLUGS = [
  "new",
  "mood",
  "room",
  "style",
  "color",
  "wall",
  "photo",
  "results",
  "verify",
] as const;

export function isReservedSlug(slug: string): boolean {
  const normalized = slug.toLowerCase();
  return RESERVED_SLUGS.some((reserved) => reserved === normalized);
}
