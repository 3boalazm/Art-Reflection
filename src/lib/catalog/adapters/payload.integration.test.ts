import { randomInt, randomUUID } from "node:crypto";

import config from "@payload-config";
import { sql } from "@payloadcms/db-postgres";
import { getPayload } from "payload";
import type { Payload } from "payload";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { seedReferenceData } from "@/lib/pricing/seed-reference";
import type { PriceRule } from "@/lib/pricing/types";
import { seedShippingZones } from "@/lib/shipping/seed-zones";

import { seedArtworks, seedCollections, seedTags } from "../seed-catalog";
import { seedCatalog, type SeedReport, type SeededCollection } from "../seed/service";
import { payloadCatalogRepository } from "./payload";

/**
 * The preview catalog, seeded into a real Postgres database and read back
 * through the Payload adapter. Run with `pnpm test:integration` against a
 * disposable database only (CI: a `postgres:16` service, migrated first).
 *
 * The seeded catalog is this database's shared fixture and is left in
 * place; the rows this file adds on top (a draft work, an inactive tag, a
 * test collection) are removed again.
 */

const SEEDED: Record<SeededCollection, number> = {
  tags: seedTags.length,
  artworks: seedArtworks.length,
  "art-collections": seedCollections.length,
  "print-sizes": seedReferenceData.sizes.length,
  "frame-profiles": seedReferenceData.frames.length,
  "mount-options": seedReferenceData.mounts.length,
  "pricing-tiers": seedReferenceData.tiers.length,
  "price-rules": seedReferenceData.priceRules.length,
  "wall-bundle-rules": seedReferenceData.bundleRules.length,
  "shipping-zones": seedShippingZones.length,
};
const COLLECTIONS = Object.keys(SEEDED) as SeededCollection[];

let payload: Payload;
let firstRun: SeedReport;

beforeAll(async () => {
  payload = await getPayload({ config });
  // On a fresh database this writes about 120 rows, each with its audit row.
  firstRun = await seedCatalog(payload);
}, 180_000);

afterAll(async () => {
  await payload?.destroy();
});

/** Rows per catalog table, plus the audit trail: any write the seed makes shows up in one of them. */
async function rowCounts(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const collection of COLLECTIONS) {
    const result = await payload.count({ collection, overrideAccess: true });
    counts[collection] = result.totalDocs;
  }
  const audit = await payload.db.drizzle.execute(sql`select count(*)::int as value from audit_logs`);
  counts["audit-logs"] = Number((audit.rows.at(0) as { value?: unknown } | undefined)?.value);
  return counts;
}

const byCode = <T extends { code: string }>(items: readonly T[]): T[] =>
  [...items].sort((a, b) => a.code.localeCompare(b.code));

const ruleKey = (rule: PriceRule): string => `${rule.sizeCode}|${rule.frameCode ?? ""}|${rule.mountCode ?? ""}`;
const byRuleKey = (rules: readonly PriceRule[]): PriceRule[] =>
  [...rules].sort((a, b) => ruleKey(a).localeCompare(ruleKey(b)));

describe("seedCatalog (real Postgres)", () => {
  it("accounts for every seed row on the first run", () => {
    for (const collection of COLLECTIONS) {
      const counts = firstRun[collection];
      expect(counts.created + counts.updated + counts.unchanged, collection).toBe(SEEDED[collection]);
    }
  });

  it("changes nothing when it runs again", async () => {
    const before = await rowCounts();
    const second = await seedCatalog(payload);
    const after = await rowCounts();

    for (const collection of COLLECTIONS) {
      expect(second[collection], collection).toEqual({ created: 0, updated: 0, unchanged: SEEDED[collection] });
    }
    // The first run saved the global (or someone had already): a second run never touches it.
    expect(second.storeSettings).toBe("kept");
    // No new rows anywhere, and no audit rows: nothing was written at all.
    expect(after).toEqual(before);
    for (const collection of COLLECTIONS) {
      expect(after[collection], collection).toBeGreaterThanOrEqual(SEEDED[collection]);
    }
  }, 120_000);
});

describe("payloadCatalogRepository.loadSnapshot (real Postgres)", () => {
  it("returns the published works exactly as the seed defines them", async () => {
    const snapshot = await payloadCatalogRepository.loadSnapshot();

    expect(snapshot.artworks).toHaveLength(seedArtworks.length);
    // Every field, including each work's tag slugs per type, in their stored order.
    expect(byCode(snapshot.artworks)).toEqual(byCode(seedArtworks));
    // Sorted by code, so the snapshot is the same on every read.
    expect(snapshot.artworks.map((artwork) => artwork.code)).toEqual(byCode(seedArtworks).map((artwork) => artwork.code));
  });

  it("maps tags and collections back to slugs", async () => {
    const snapshot = await payloadCatalogRepository.loadSnapshot();

    // Taxonomy order: type by type, then each type's own order.
    expect(snapshot.tags).toEqual(seedTags);

    // Collections in their `order`, artwork ids resolved to slugs in the curated order.
    expect(snapshot.collections).toEqual(seedCollections);

    const nile = snapshot.artworks.find((artwork) => artwork.slug === "nile-at-dusk");
    expect(nile?.moods).toEqual(["warm", "calm"]);
    expect(nile?.rooms).toEqual(["living-room", "dining-room"]);
    expect(nile?.styles).toEqual(["abstract", "egyptian-contemporary"]);
    expect(nile?.colors).toEqual(["earth"]);
    expect(nile?.subjects).toEqual(["landscape", "water"]);
  });

  it("returns reference data equal to the seed's", async () => {
    const { reference, shippingZones, settings } = await payloadCatalogRepository.loadSnapshot();

    expect(reference.sizes).toEqual(seedReferenceData.sizes);
    expect(reference.frames).toEqual(seedReferenceData.frames);
    expect(reference.mounts).toEqual(seedReferenceData.mounts);
    expect(byCode(reference.tiers)).toEqual(byCode(seedReferenceData.tiers));
    expect(reference.bundleRules).toEqual(seedReferenceData.bundleRules);
    expect(reference.settings).toEqual({ roundingMinor: 1000, discountRoundingMinor: 100, currency: "EGP" });

    expect(reference.priceRules).toHaveLength(seedReferenceData.priceRules.length);
    expect(byRuleKey(reference.priceRules)).toEqual(byRuleKey(seedReferenceData.priceRules));
    const oakMountedA3 = reference.priceRules.find(
      (rule) => rule.sizeCode === "A3" && rule.frameCode === "OAK" && rule.mountCode === "WHITE",
    );
    expect(oakMountedA3?.basePriceMinor).toBe(190000);
    // "No frame" survives the round trip as null, not as an empty string.
    const unframedA3 = reference.priceRules.find((rule) => rule.sizeCode === "A3" && rule.frameCode === null);
    expect(unframedA3).toMatchObject({ mountCode: null, basePriceMinor: 55000 });

    expect(byCode(shippingZones)).toEqual(byCode(seedShippingZones));
    expect(settings).toEqual({ mode: "preview" });
  });

  it("leaves out drafts, inactive tags and unpublished collection members", async () => {
    const run = randomUUID().slice(0, 8);
    const draftSlug = `it-draft-${run}`;
    const collectionSlug = `it-collection-${run}`;
    const tagSlug = `it-inactive-${run}`;
    const bilingual = { en: "Integration test", ar: "اختبار" };

    const published = await payload.find({
      collection: "artworks",
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: "nile-at-dusk" } },
    });
    const publishedId = published.docs.at(0)?.id;
    expect(publishedId).toBeDefined();

    const created: { collection: "art-collections" | "artworks" | "tags"; id: number }[] = [];
    try {
      const draft = await payload.create({
        collection: "artworks",
        data: {
          title: bilingual,
          slug: draftSlug,
          // Seed codes are 0101-0137; this range never meets them.
          code: String(randomInt(9000, 10000)),
          alt: bilingual,
          description: bilingual,
          image: { src: "/images/art/nile-at-dusk.webp", width: 100, height: 100, swatchHex: "#EADFCB" },
          orientation: "portrait",
          availableSizes: ["A3"],
          tierCode: "standard",
          defaultConfig: { size: "A3" },
          curatorRank: 0,
          status: "draft",
        },
        depth: 0,
        overrideAccess: true,
      });
      created.push({ collection: "artworks", id: draft.id });

      const inactiveTag = await payload.create({
        collection: "tags",
        data: { type: "mood", slug: tagSlug, name: bilingual, order: 99, active: false },
        depth: 0,
        overrideAccess: true,
      });
      created.push({ collection: "tags", id: inactiveTag.id });

      const mixed = await payload.create({
        collection: "art-collections",
        data: {
          title: bilingual,
          slug: collectionSlug,
          pointOfView: bilingual,
          artworks: [draft.id, publishedId as number],
          featured: false,
          order: 99,
          status: "published",
        },
        depth: 0,
        overrideAccess: true,
      });
      created.push({ collection: "art-collections", id: mixed.id });

      const snapshot = await payloadCatalogRepository.loadSnapshot();

      expect(snapshot.artworks.some((artwork) => artwork.slug === draftSlug)).toBe(false);
      expect(snapshot.artworks).toHaveLength(seedArtworks.length);
      expect(snapshot.tags.some((tag) => tag.slug === tagSlug)).toBe(false);
      // The collection itself is published; its draft member is not shown.
      expect(snapshot.collections.find((collection) => collection.slug === collectionSlug)?.artworkSlugs).toEqual([
        "nile-at-dusk",
      ]);
    } finally {
      for (const row of created.reverse()) {
        await payload.delete({ id: row.id, collection: row.collection, depth: 0, overrideAccess: true });
      }
    }
  });
});

describe("catalog constraints (real Postgres)", () => {
  /** The SQLSTATE a statement was refused with, or "resolved" when it went through. */
  async function refusal(statement: ReturnType<typeof sql>): Promise<string> {
    try {
      await payload.db.drizzle.execute(statement);
      return "resolved";
    } catch (error) {
      let current: unknown = error;
      for (let depth = 0; depth < 5 && typeof current === "object" && current !== null; depth += 1) {
        const { cause, code } = current as { cause?: unknown; code?: unknown };
        if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) {
          return code;
        }
        current = cause;
      }
      return "unknown";
    }
  }

  const CHECK_VIOLATION = "23514";
  const UNIQUE_VIOLATION = "23505";

  it("refuses a second tag with the same type and slug", async () => {
    expect(
      await refusal(
        sql`insert into tags (type, slug, name_en, name_ar) values ('mood', 'calm', 'Calm again', 'هادئ')`,
      ),
    ).toBe(UNIQUE_VIOLATION);
  });

  it("refuses a tag type outside the list", async () => {
    expect(
      await refusal(
        sql`insert into tags (type, slug, name_en, name_ar) values ('season', ${`it-${randomUUID()}`}, 'x', 'x')`,
      ),
    ).toBe(CHECK_VIOLATION);
  });

  it("refuses a duplicate price rule even when frame and mount are both empty", async () => {
    // Plain UNIQUE would let two unframed A3 rules through, because NULLs never equal each other.
    expect(
      await refusal(sql`insert into price_rules (size_code, base_price_minor) values ('A3', 12300)`),
    ).toBe(UNIQUE_VIOLATION);
  });

  it("refuses a mount without a frame, and a price that is not positive", async () => {
    expect(
      await refusal(
        sql`insert into price_rules (size_code, mount_code, base_price_minor) values ('A3', 'WHITE', 12300)`,
      ),
    ).toBe(CHECK_VIOLATION);
    expect(
      await refusal(
        sql`insert into price_rules (size_code, frame_code, base_price_minor) values (${`IT${randomUUID()}`}, 'OAK', 0)`,
      ),
    ).toBe(CHECK_VIOLATION);
  });

  it("refuses an artwork status outside the list", async () => {
    expect(await refusal(sql`update artworks set status = 'hidden' where slug = 'nile-at-dusk'`)).toBe(
      CHECK_VIOLATION,
    );
  });
});
