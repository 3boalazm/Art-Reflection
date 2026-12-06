import type { Orientation } from "@/lib/pricing/types";

import { TAG_TYPES, tagSlugsOf, type ListedArtwork, type Tag, type TagType } from "./types";

/**
 * Listing state lives in the URL (02 §3): `?q=&mood=&room=&style=&color=
 * &subject=&orientation=&sort=&page=`. This module turns a raw query into a
 * clean one, runs it over the catalog index and counts facets. Pure, so the
 * same code backs the page, its tests and any future API.
 *
 * It filters an in-memory index on purpose: the index is one small cached
 * read (a few hundred bytes per work), and counting facets needs every row
 * anyway. When the catalog outgrows that, this is the one function to move
 * into SQL - its inputs and outputs don't change.
 */

export const SORTS = ["curated", "newest", "price-asc", "price-desc"] as const;
export type Sort = (typeof SORTS)[number];
export const DEFAULT_SORT: Sort = "curated";
export const PAGE_SIZE = 12;
const MAX_QUERY_LENGTH = 60;
const MAX_VALUES_PER_FACET = 8;

export const ORIENTATIONS: Orientation[] = ["portrait", "landscape"];

export interface ListingQuery {
  q: string;
  tags: Record<TagType, string[]>;
  orientation: Orientation[];
  sort: Sort;
  page: number;
}

export type RawSearchParams = Record<string, string | string[] | undefined>;

export const EMPTY_QUERY: ListingQuery = {
  q: "",
  tags: { mood: [], room: [], style: [], color: [], subject: [] },
  orientation: [],
  sort: DEFAULT_SORT,
  page: 1,
};

function readList(raw: string | string[] | undefined): string[] {
  const joined = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const seen = new Set<string>();
  for (const part of joined.split(",")) {
    const value = part.trim().toLowerCase();
    if (/^[a-z0-9-]{1,40}$/.test(value)) {
      seen.add(value);
    }
  }
  return Array.from(seen).sort().slice(0, MAX_VALUES_PER_FACET);
}

function readSingle(raw: string | string[] | undefined): string {
  return (Array.isArray(raw) ? raw[0] : raw) ?? "";
}

/** Unknown values are dropped rather than rejected: a stale link still shows a listing. */
export function parseListingQuery(params: RawSearchParams, knownTags: Tag[] = []): ListingQuery {
  const known = new Set(knownTags.map((tag) => `${tag.type}:${tag.slug}`));
  const tags = { ...EMPTY_QUERY.tags };
  for (const type of TAG_TYPES) {
    const values = readList(params[type]);
    tags[type] = knownTags.length > 0 ? values.filter((slug) => known.has(`${type}:${slug}`)) : values;
  }

  const sortRaw = readSingle(params.sort);
  const sort = (SORTS as readonly string[]).includes(sortRaw) ? (sortRaw as Sort) : DEFAULT_SORT;

  const pageRaw = Number.parseInt(readSingle(params.page), 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 && pageRaw < 10_000 ? pageRaw : 1;

  const orientation = readList(params.orientation).filter((value): value is Orientation =>
    (ORIENTATIONS as string[]).includes(value),
  );

  const q = readSingle(params.q).replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH);

  return { q, tags, orientation, sort, page };
}

/** The canonical query string for a listing state; defaults are omitted so equal states share one URL. */
export function serializeListingQuery(query: ListingQuery): string {
  const params = new URLSearchParams();
  if (query.q) {
    params.set("q", query.q);
  }
  for (const type of TAG_TYPES) {
    if (query.tags[type].length > 0) {
      params.set(type, [...query.tags[type]].sort().join(","));
    }
  }
  if (query.orientation.length > 0) {
    params.set("orientation", [...query.orientation].sort().join(","));
  }
  if (query.sort !== DEFAULT_SORT) {
    params.set("sort", query.sort);
  }
  if (query.page > 1) {
    params.set("page", String(query.page));
  }
  // Commas are readable and safe in a query; keep them unescaped.
  return params.toString().replace(/%2C/g, ",");
}

export function countActiveFilters(query: ListingQuery): number {
  return (
    TAG_TYPES.reduce((sum, type) => sum + query.tags[type].length, 0) +
    query.orientation.length +
    (query.q ? 1 : 0)
  );
}

export function toggleTag(query: ListingQuery, type: TagType, slug: string): ListingQuery {
  const current = query.tags[type];
  const next = current.includes(slug) ? current.filter((value) => value !== slug) : [...current, slug];
  return { ...query, page: 1, tags: { ...query.tags, [type]: next } };
}

export function toggleOrientation(query: ListingQuery, value: Orientation): ListingQuery {
  const next = query.orientation.includes(value)
    ? query.orientation.filter((item) => item !== value)
    : [...query.orientation, value];
  return { ...query, page: 1, orientation: next };
}

/**
 * Folds text for matching: lower case, Latin accents and Arabic diacritics
 * removed, the Arabic letter variants people type interchangeably unified
 * (06 §13). Applied to both the query and the indexed text.
 */
export function foldText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ًͯ-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function searchTextOf(artwork: ListedArtwork, tagNames: Map<string, Tag>): string {
  const parts = [artwork.title.en, artwork.title.ar, artwork.code, artwork.description.en, artwork.description.ar];
  for (const type of TAG_TYPES) {
    for (const slug of tagSlugsOf(artwork, type)) {
      const tag = tagNames.get(`${type}:${slug}`);
      if (tag) {
        parts.push(tag.name.en, tag.name.ar);
      }
    }
  }
  return foldText(parts.join(" "));
}

type Predicate = (artwork: ListedArtwork) => boolean;

function buildPredicates(query: ListingQuery, tags: Tag[]): { key: string; test: Predicate }[] {
  const predicates: { key: string; test: Predicate }[] = [];

  if (query.q) {
    const tagNames = new Map(tags.map((tag) => [`${tag.type}:${tag.slug}`, tag]));
    const tokens = foldText(query.q).split(" ").filter(Boolean);
    if (tokens.length > 0) {
      predicates.push({
        key: "q",
        test: (artwork) => {
          const haystack = searchTextOf(artwork, tagNames);
          return tokens.every((token) => haystack.includes(token));
        },
      });
    }
  }

  for (const type of TAG_TYPES) {
    const selected = query.tags[type];
    if (selected.length > 0) {
      // Values of one facet are alternatives (calm OR warm); facets combine (AND).
      predicates.push({
        key: type,
        test: (artwork) => tagSlugsOf(artwork, type).some((slug) => selected.includes(slug)),
      });
    }
  }

  if (query.orientation.length > 0) {
    predicates.push({
      key: "orientation",
      test: (artwork) => query.orientation.includes(artwork.orientation),
    });
  }

  return predicates;
}

/** Every sort ends on the code, so equal keys never reorder between pages (08 §4). */
function compare(sort: Sort): (a: ListedArtwork, b: ListedArtwork) => number {
  const byCode = (a: ListedArtwork, b: ListedArtwork) => a.code.localeCompare(b.code);
  switch (sort) {
    case "curated":
      return (a, b) => a.curatorRank - b.curatorRank || byCode(a, b);
    case "newest":
      return (a, b) => b.publishedAt.localeCompare(a.publishedAt) || byCode(a, b);
    case "price-asc":
      return (a, b) =>
        (a.fromPriceMinor ?? Number.MAX_SAFE_INTEGER) - (b.fromPriceMinor ?? Number.MAX_SAFE_INTEGER) ||
        byCode(a, b);
    case "price-desc":
      return (a, b) => (b.fromPriceMinor ?? -1) - (a.fromPriceMinor ?? -1) || byCode(a, b);
  }
}

export interface FacetValue {
  slug: string;
  count: number;
  selected: boolean;
}

export interface ListingResult {
  query: ListingQuery;
  items: ListedArtwork[];
  total: number;
  /** Works in the catalog before any filter. */
  catalogTotal: number;
  page: number;
  pageCount: number;
  facets: Record<TagType, FacetValue[]>;
  orientations: { value: Orientation; count: number; selected: boolean }[];
}

export function runListing(catalog: ListedArtwork[], query: ListingQuery, tags: Tag[]): ListingResult {
  const predicates = buildPredicates(query, tags);
  const matches = catalog.filter((artwork) => predicates.every((predicate) => predicate.test(artwork)));
  const sorted = [...matches].sort(compare(query.sort));

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  // An out-of-range page (a filter narrowed the set) lands on the last real one.
  const page = Math.min(query.page, pageCount);
  const items = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // A facet's counts answer "what would I get if I also picked this?", so
  // they apply every filter except the facet's own.
  const withoutFacet = (key: string) =>
    catalog.filter((artwork) =>
      predicates.every((predicate) => predicate.key === key || predicate.test(artwork)),
    );

  const facets = {} as Record<TagType, FacetValue[]>;
  for (const type of TAG_TYPES) {
    const pool = withoutFacet(type);
    facets[type] = tags
      .filter((tag) => tag.type === type)
      .sort((a, b) => a.order - b.order)
      .map((tag) => ({
        slug: tag.slug,
        count: pool.filter((artwork) => tagSlugsOf(artwork, type).includes(tag.slug)).length,
        selected: query.tags[type].includes(tag.slug),
      }))
      // A value nothing in the catalog uses is noise; a selected one stays so it can be cleared.
      .filter(
        (value) =>
          value.selected || catalog.some((artwork) => tagSlugsOf(artwork, type).includes(value.slug)),
      );
  }

  const orientationPool = withoutFacet("orientation");
  const orientations = ORIENTATIONS.map((value) => ({
    value,
    count: orientationPool.filter((artwork) => artwork.orientation === value).length,
    selected: query.orientation.includes(value),
  }));

  return {
    query: { ...query, page },
    items,
    total: sorted.length,
    catalogTotal: catalog.length,
    page,
    pageCount,
    facets,
    orientations,
  };
}
