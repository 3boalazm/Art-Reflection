import "server-only";

import { getCatalog } from "@/lib/catalog/queries";

/** Locale-less paths of every indexable storefront page. */
export async function sitemapPaths(): Promise<string[]> {
  const catalog = await getCatalog();
  return [
    "",
    "/shop",
    "/collections",
    ...catalog.collections.map((collection) => `/collections/${collection.slug}`),
    ...catalog.artworks.map((artwork) => `/art/${artwork.slug}`),
    "/about",
    "/help",
  ];
}
