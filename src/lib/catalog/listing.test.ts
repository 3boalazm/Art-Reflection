import { describe, expect, it } from "vitest";

import {
  EMPTY_QUERY,
  PAGE_SIZE,
  countActiveFilters,
  foldText,
  parseListingQuery,
  runListing,
  serializeListingQuery,
  toggleOrientation,
  toggleTag,
} from "./listing";
import { seedArtworks, seedCollections, seedTags } from "./seed-catalog";
import { TAG_TYPES, tagSlugsOf, type ListedArtwork } from "./types";

// Prices here only need to differ so the price sorts are observable.
const catalog: ListedArtwork[] = seedArtworks.map((artwork, index) => ({
  ...artwork,
  fromPriceMinor: 35_000 + (index % 5) * 10_000,
}));

describe("seed catalog integrity", () => {
  it("has unique slugs and four-digit unique codes", () => {
    expect(new Set(seedArtworks.map((a) => a.slug)).size).toBe(seedArtworks.length);
    expect(new Set(seedArtworks.map((a) => a.code)).size).toBe(seedArtworks.length);
    for (const artwork of seedArtworks) {
      expect(artwork.code).toMatch(/^[0-9]{4}$/);
      expect(artwork.slug).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it("gives every work a unique curator rank from 1", () => {
    const ranks = seedArtworks.map((a) => a.curatorRank).sort((a, b) => a - b);
    expect(ranks).toEqual(seedArtworks.map((_, index) => index + 1));
  });

  it("only uses tags that exist, with the publish rules 06 §3 sets", () => {
    const known = new Set(seedTags.map((tag) => `${tag.type}:${tag.slug}`));
    for (const artwork of seedArtworks) {
      for (const type of TAG_TYPES) {
        for (const slug of tagSlugsOf(artwork, type)) {
          expect(known.has(`${type}:${slug}`), `${artwork.slug} → ${type}:${slug}`).toBe(true);
        }
      }
      expect(artwork.moods.length).toBeGreaterThanOrEqual(1);
      expect(artwork.moods.length).toBeLessThanOrEqual(2);
      expect(artwork.rooms.length).toBeGreaterThanOrEqual(1);
      expect(artwork.rooms.length).toBeLessThanOrEqual(3);
      expect(artwork.styles.length).toBeGreaterThanOrEqual(1);
      expect(artwork.colors.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("has both languages for every title, alt text and description", () => {
    for (const artwork of seedArtworks) {
      for (const field of [artwork.title, artwork.alt, artwork.description]) {
        expect(field.en.trim().length).toBeGreaterThan(0);
        expect(field.ar.trim().length).toBeGreaterThan(0);
        expect(field.ar).not.toMatch(/[٠-٩]/);
      }
    }
  });

  it("only puts real works in collections", () => {
    const slugs = new Set(seedArtworks.map((a) => a.slug));
    for (const collection of seedCollections) {
      expect(collection.artworkSlugs.length).toBeGreaterThan(0);
      for (const slug of collection.artworkSlugs) {
        expect(slugs.has(slug), `${collection.slug} → ${slug}`).toBe(true);
      }
    }
  });
});

describe("parseListingQuery", () => {
  it("returns the empty query for no parameters", () => {
    expect(parseListingQuery({})).toEqual(EMPTY_QUERY);
  });

  it("reads comma lists and repeated keys, lower-cased, de-duplicated and sorted", () => {
    const query = parseListingQuery({ mood: "Warm,calm,warm", room: ["bedroom", "hallway"] });
    expect(query.tags.mood).toEqual(["calm", "warm"]);
    expect(query.tags.room).toEqual(["bedroom", "hallway"]);
  });

  it("drops values that are not real tags when the taxonomy is given", () => {
    const query = parseListingQuery({ mood: "calm,nonsense", color: "<script>" }, seedTags);
    expect(query.tags.mood).toEqual(["calm"]);
    expect(query.tags.color).toEqual([]);
  });

  it("falls back on a bad sort, page or orientation", () => {
    const query = parseListingQuery({ sort: "cheapest", page: "-3", orientation: "portrait,diagonal" });
    expect(query.sort).toBe("curated");
    expect(query.page).toBe(1);
    expect(query.orientation).toEqual(["portrait"]);
  });

  it("trims and caps the search text", () => {
    expect(parseListingQuery({ q: "   nile   at   dusk  " }).q).toBe("nile at dusk");
    expect(parseListingQuery({ q: "x".repeat(500) }).q.length).toBe(60);
  });
});

describe("serializeListingQuery", () => {
  it("omits defaults", () => {
    expect(serializeListingQuery(EMPTY_QUERY)).toBe("");
  });

  it("round-trips through parse", () => {
    const query = parseListingQuery(
      { q: "lake", mood: "calm,elegant", orientation: "landscape", sort: "price-asc", page: "2" },
      seedTags,
    );
    const serialized = serializeListingQuery(query);
    expect(serialized).toBe("q=lake&mood=calm,elegant&orientation=landscape&sort=price-asc&page=2");
    const params = Object.fromEntries(new URLSearchParams(serialized));
    expect(parseListingQuery(params, seedTags)).toEqual(query);
  });

  it("gives equal states one URL whatever order the values arrived in", () => {
    const a = serializeListingQuery(parseListingQuery({ mood: "warm,calm" }));
    const b = serializeListingQuery(parseListingQuery({ mood: "calm,warm" }));
    expect(a).toBe(b);
  });
});

describe("toggles", () => {
  it("adds and removes a tag and resets the page", () => {
    const start = { ...EMPTY_QUERY, page: 3 };
    const added = toggleTag(start, "mood", "calm");
    expect(added.tags.mood).toEqual(["calm"]);
    expect(added.page).toBe(1);
    expect(toggleTag(added, "mood", "calm").tags.mood).toEqual([]);
  });

  it("adds and removes an orientation", () => {
    const added = toggleOrientation(EMPTY_QUERY, "portrait");
    expect(added.orientation).toEqual(["portrait"]);
    expect(toggleOrientation(added, "portrait").orientation).toEqual([]);
  });

  it("counts active filters", () => {
    const query = parseListingQuery({ q: "lake", mood: "calm,warm", orientation: "portrait" });
    expect(countActiveFilters(query)).toBe(4);
    expect(countActiveFilters(EMPTY_QUERY)).toBe(0);
  });
});

describe("foldText", () => {
  it("unifies Arabic letter variants and strips diacritics", () => {
    expect(foldText("مُلهِم")).toBe("ملهم");
    expect(foldText("أشعة الغابة")).toBe(foldText("اشعه الغابه"));
  });

  it("lower-cases and strips Latin accents and punctuation", () => {
    expect(foldText("Grid Study No. 4")).toBe("grid study no 4");
    expect(foldText("Café")).toBe("cafe");
  });
});

const TOTAL = seedArtworks.length;
const LAST_PAGE = Math.ceil(TOTAL / PAGE_SIZE);

describe("runListing", () => {
  it("returns the whole catalog, paginated, for the empty query", () => {
    const result = runListing(catalog, EMPTY_QUERY, seedTags);
    expect(result.total).toBe(TOTAL);
    expect(result.catalogTotal).toBe(TOTAL);
    expect(result.items).toHaveLength(PAGE_SIZE);
    expect(result.pageCount).toBe(LAST_PAGE);
    expect(result.items[0]?.curatorRank).toBe(1);
  });

  it("gives every work exactly once across the pages", () => {
    const slugs: string[] = [];
    for (let page = 1; page <= LAST_PAGE; page += 1) {
      slugs.push(...runListing(catalog, { ...EMPTY_QUERY, page }, seedTags).items.map((a) => a.slug));
    }
    expect(slugs).toHaveLength(TOTAL);
    expect(new Set(slugs).size).toBe(TOTAL);
  });

  it("clamps a page past the end to the last page", () => {
    const result = runListing(catalog, { ...EMPTY_QUERY, page: 99 }, seedTags);
    expect(result.page).toBe(LAST_PAGE);
    expect(result.items).toHaveLength(TOTAL - (LAST_PAGE - 1) * PAGE_SIZE);
  });

  it("treats values in one facet as alternatives and facets as conjunctions", () => {
    const either = runListing(catalog, parseListingQuery({ mood: "bold,creative" }), seedTags);
    for (const item of either.items) {
      expect(item.moods.some((mood) => ["bold", "creative"].includes(mood))).toBe(true);
    }
    const both = runListing(catalog, parseListingQuery({ mood: "calm", color: "blue" }), seedTags);
    expect(both.total).toBeGreaterThan(0);
    for (const item of both.items) {
      expect(item.moods).toContain("calm");
      expect(item.colors).toContain("blue");
    }
    expect(both.total).toBeLessThan(either.total + TOTAL);
  });

  it("filters by orientation", () => {
    const result = runListing(catalog, parseListingQuery({ orientation: "portrait" }), seedTags);
    expect(result.total).toBe(seedArtworks.filter((a) => a.orientation === "portrait").length);
  });

  it("searches titles in both languages, codes and tag names", () => {
    const run = (q: string) => runListing(catalog, parseListingQuery({ q }), seedTags);
    expect(run("nile").items.map((a) => a.slug)).toEqual(["nile-at-dusk"]);
    expect(run("النيل").items.map((a) => a.slug)).toEqual(["nile-at-dusk"]);
    expect(run("0122").items.map((a) => a.slug)).toEqual(["alpine-lake"]);
    expect(run("غرفه النوم").total).toBe(seedArtworks.filter((a) => a.rooms.includes("bedroom")).length);
    expect(run("no such thing").total).toBe(0);
  });

  it("requires every search word", () => {
    const result = runListing(catalog, parseListingQuery({ q: "lake frozen" }), seedTags);
    expect(result.items.map((a) => a.slug)).toEqual(["frozen-lake-birches"]);
  });

  it("sorts by newest and by price in both directions, stably", () => {
    const newest = runListing(catalog, { ...EMPTY_QUERY, sort: "newest" }, seedTags);
    expect(newest.items[0]?.code).toBe("0137");

    const asc = runListing(catalog, { ...EMPTY_QUERY, sort: "price-asc" }, seedTags).items;
    for (let i = 1; i < asc.length; i += 1) {
      expect(asc[i]!.fromPriceMinor!).toBeGreaterThanOrEqual(asc[i - 1]!.fromPriceMinor!);
    }
    const desc = runListing(catalog, { ...EMPTY_QUERY, sort: "price-desc" }, seedTags).items;
    for (let i = 1; i < desc.length; i += 1) {
      expect(desc[i]!.fromPriceMinor!).toBeLessThanOrEqual(desc[i - 1]!.fromPriceMinor!);
    }
  });

  it("counts a facet without its own selection, and other facets with it", () => {
    const result = runListing(catalog, parseListingQuery({ mood: "calm" }), seedTags);
    const calm = result.facets.mood.find((value) => value.slug === "calm");
    const warm = result.facets.mood.find((value) => value.slug === "warm");
    expect(calm?.selected).toBe(true);
    expect(calm?.count).toBe(seedArtworks.filter((a) => a.moods.includes("calm")).length);
    // Picking "warm" as well would add warm works, so its count ignores the mood filter.
    expect(warm?.count).toBe(seedArtworks.filter((a) => a.moods.includes("warm")).length);
    // Other facets are narrowed by the mood filter.
    const blue = result.facets.color.find((value) => value.slug === "blue");
    expect(blue?.count).toBe(
      seedArtworks.filter((a) => a.moods.includes("calm") && a.colors.includes("blue")).length,
    );
  });

  it("hides tag values no work uses", () => {
    const result = runListing(catalog, EMPTY_QUERY, seedTags);
    expect(result.facets.style.map((value) => value.slug)).not.toContain("typography");
    expect(result.facets.color.map((value) => value.slug)).not.toContain("multicolor");
  });

  it("returns an empty, well-formed result when nothing matches", () => {
    const result = runListing(catalog, parseListingQuery({ q: "zzzz" }), seedTags);
    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.pageCount).toBe(1);
    expect(result.page).toBe(1);
  });
});
