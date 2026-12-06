import "server-only";

import { unstable_cache } from "next/cache";
import { cache } from "react";

import { serverEnv } from "@/lib/env";
import { fromPriceMinor } from "@/lib/pricing/resolve";

import { memoryCatalogRepository } from "./adapters/memory";
import { parseListingQuery, runListing, type ListingResult, type RawSearchParams } from "./listing";
import type { CatalogRepository, CatalogSnapshot } from "./port";
import { toArtworkRef } from "./refs";
import { relatedArtworks } from "./related";
import type { ArtCollection, ListedArtwork, StoreMode } from "./types";

/**
 * The storefront's catalog reads. Everything published is public, so there
 * is no ownership check here; what this file guarantees is that pages only
 * ever see published works and active reference data (the adapters filter),
 * and that a price shown on a cached page came from the pricing engine.
 */

async function repository(): Promise<CatalogRepository> {
  if (serverEnv.DATA_BACKEND === "memory") {
    return memoryCatalogRepository;
  }
  // Loaded on demand so the in-memory backend never initialises Payload.
  const { payloadCatalogRepository } = await import("./adapters/payload");
  return payloadCatalogRepository;
}

/** Uncached. Cart writes and checkout quote from this, never from the cache below (08 §4). */
export async function loadFreshSnapshot(): Promise<CatalogSnapshot> {
  return (await repository()).loadSnapshot();
}

export const CATALOG_TAG = "catalog";
export const PRICING_TAG = "pricing";

/** One cached read behind every catalog page; Payload hooks revalidate the tags on publish and on pricing saves. */
const loadCachedSnapshot = unstable_cache(loadFreshSnapshot, ["catalog-snapshot-v1"], {
  tags: [CATALOG_TAG, PRICING_TAG],
  revalidate: 300,
});

export interface Catalog extends CatalogSnapshot {
  listed: ListedArtwork[];
}

export const getCatalog = cache(async (): Promise<Catalog> => {
  // The in-memory backend is already a module read, and caching it would hide seed edits for five minutes.
  const snapshot = serverEnv.DATA_BACKEND === "memory" ? await loadFreshSnapshot() : await loadCachedSnapshot();
  return {
    ...snapshot,
    listed: snapshot.artworks.map((artwork) => ({
      ...artwork,
      fromPriceMinor: fromPriceMinor(toArtworkRef(artwork), snapshot.reference),
    })),
  };
});

export async function getListing(searchParams: RawSearchParams): Promise<{ catalog: Catalog; result: ListingResult }> {
  const catalog = await getCatalog();
  const query = parseListingQuery(searchParams, catalog.tags);
  return { catalog, result: runListing(catalog.listed, query, catalog.tags) };
}

export async function getArtwork(slug: string): Promise<{ catalog: Catalog; artwork: ListedArtwork } | null> {
  const catalog = await getCatalog();
  const artwork = catalog.listed.find((item) => item.slug === slug);
  return artwork ? { catalog, artwork } : null;
}

export async function getRelated(artwork: ListedArtwork, limit = 4): Promise<ListedArtwork[]> {
  const catalog = await getCatalog();
  return relatedArtworks(artwork, catalog.listed, limit);
}

export interface CollectionWithWorks extends ArtCollection {
  works: ListedArtwork[];
}

function withWorks(collection: ArtCollection, listed: ListedArtwork[]): CollectionWithWorks {
  const bySlug = new Map(listed.map((artwork) => [artwork.slug, artwork]));
  return {
    ...collection,
    // A collection only shows what is published; an unpublished member is skipped, not an error.
    works: collection.artworkSlugs.flatMap((slug) => bySlug.get(slug) ?? []),
  };
}

export async function getCollections(): Promise<CollectionWithWorks[]> {
  const catalog = await getCatalog();
  return [...catalog.collections]
    .sort((a, b) => a.order - b.order)
    .map((collection) => withWorks(collection, catalog.listed))
    .filter((collection) => collection.works.length > 0);
}

export async function getCollection(slug: string): Promise<CollectionWithWorks | null> {
  return (await getCollections()).find((collection) => collection.slug === slug) ?? null;
}

/** For the page chrome: a failed read shows the preview notice rather than hiding it. */
export async function getStoreMode(): Promise<StoreMode> {
  try {
    return (await getCatalog()).settings.mode;
  } catch {
    return "preview";
  }
}
