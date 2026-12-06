import { serializeListingQuery, type ListingQuery } from "@/lib/catalog/listing";

/** The listing URL for a query, without the locale (the `Link` adds it). */
export function shopHref(query: ListingQuery): string {
  const search = serializeListingQuery(query);
  return search ? `/shop?${search}` : "/shop";
}
