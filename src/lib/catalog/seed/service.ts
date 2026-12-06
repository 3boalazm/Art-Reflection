import type { CollectionSlug, Payload } from "payload";

import { seedReferenceData } from "@/lib/pricing/seed-reference";
import { seedShippingZones } from "@/lib/shipping/seed-zones";

import { seedArtworks, seedCollections, seedTags } from "../seed-catalog";
import type { TagType } from "../types";

/**
 * Loads the preview catalog (06 §16 "development placeholders") into the
 * database: the taxonomy, the 22 sample works, their collections, the
 * pricing reference data and the delivery zones, exactly as the seed
 * modules define them. `scripts/seed.ts` runs it for local development and
 * the end-to-end job; the integration tests call it directly.
 *
 * Idempotent: every row is matched by its natural key and written only
 * when it is missing or differs, so a second run changes nothing (and adds
 * no audit rows). It never deletes: rows staff added stay.
 *
 * Never for production. The guard is in `scripts/seed.ts`, before a
 * database connection exists.
 */

export interface SeedCounts {
  created: number;
  updated: number;
  unchanged: number;
}

export type SeededCollection =
  | "tags"
  | "artworks"
  | "art-collections"
  | "print-sizes"
  | "frame-profiles"
  | "mount-options"
  | "pricing-tiers"
  | "price-rules"
  | "wall-bundle-rules"
  | "shipping-zones";

export type SeedReport = Record<SeededCollection, SeedCounts> & {
  /** `set`: the global had never been saved and is now `preview`. `kept`: it was left as staff set it. */
  storeSettings: "set" | "kept";
};

type Row = Record<string, unknown> & { id: number };
type Data = Record<string, unknown>;

/**
 * True when `stored` already holds everything in `wanted`. Only the keys
 * the seed sets are compared, so Payload's own columns (`id`, timestamps)
 * never count as a difference. `null` and a missing value are the same.
 * Relationships are compared as ids, which is what `depth: 0` reads back.
 */
export function holds(stored: unknown, wanted: unknown): boolean {
  if (wanted === null || wanted === undefined) {
    return stored === null || stored === undefined;
  }
  if (Array.isArray(wanted)) {
    if (wanted.length === 0) {
      // An empty has-many relationship can read back as `[]` or as nothing at all.
      return stored === null || stored === undefined || (Array.isArray(stored) && stored.length === 0);
    }
    return (
      Array.isArray(stored) &&
      stored.length === wanted.length &&
      wanted.every((item, index) => holds(stored[index], item))
    );
  }
  if (typeof wanted === "object") {
    if (typeof stored !== "object" || stored === null) {
      return false;
    }
    const record = stored as Record<string, unknown>;
    return Object.entries(wanted).every(([key, value]) => holds(record[key], value));
  }
  return stored === wanted;
}

/**
 * Upserts `items` into one collection by natural key. The collection is
 * read once, whole (the catalog is small), instead of once per row.
 *
 * The casts are deliberate: this one function writes ten collections, and
 * Payload's per-collection data types cannot be expressed over a union of
 * slugs. Each caller builds its rows from the app's own typed seed data.
 */
async function upsertAll<T>(
  payload: Payload,
  collection: SeededCollection,
  items: readonly T[],
  keyOfItem: (item: T) => string,
  keyOfRow: (row: Row) => string,
  toData: (item: T) => Data,
): Promise<{ counts: SeedCounts; idByKey: Map<string, number> }> {
  const slug: CollectionSlug = collection;
  const existing = await payload.find({ collection: slug, depth: 0, overrideAccess: true, pagination: false });
  const rowByKey = new Map<string, Row>();
  for (const doc of existing.docs) {
    const row = doc as unknown as Row;
    rowByKey.set(keyOfRow(row), row);
  }

  const counts: SeedCounts = { created: 0, updated: 0, unchanged: 0 };
  const idByKey = new Map<string, number>();

  for (const item of items) {
    const key = keyOfItem(item);
    const data = toData(item);
    const row = rowByKey.get(key);

    if (!row) {
      const created = await payload.create({ collection: slug, data: data as never, depth: 0, overrideAccess: true });
      idByKey.set(key, (created as unknown as Row).id);
      counts.created += 1;
    } else if (holds(row, data)) {
      idByKey.set(key, row.id);
      counts.unchanged += 1;
    } else {
      await payload.update({ id: row.id, collection: slug, data: data as never, depth: 0, overrideAccess: true });
      idByKey.set(key, row.id);
      counts.updated += 1;
    }
  }

  return { counts, idByKey };
}

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const byCode = (row: Row): string => text(row.code);
const bySlug = (row: Row): string => text(row.slug);

const tagKey = (type: string, slug: string): string => `${type}:${slug}`;
/** "No frame" and "no mount" are part of a price rule's identity, as in its UNIQUE NULLS NOT DISTINCT constraint. */
const priceRuleKey = (size: string, frame: string | null, mount: string | null): string =>
  `${size}|${frame ?? ""}|${mount ?? ""}`;

export async function seedCatalog(payload: Payload): Promise<SeedReport> {
  // ---- Taxonomy, then the works that point at it, then the collections that point at the works ----
  const tags = await upsertAll(
    payload,
    "tags",
    seedTags,
    (tag) => tagKey(tag.type, tag.slug),
    (row) => tagKey(text(row.type), text(row.slug)),
    (tag) => ({ type: tag.type, slug: tag.slug, name: tag.name, order: tag.order, active: true }),
  );

  const tagIds = (slugs: readonly string[], type: TagType, artworkSlug: string): number[] =>
    slugs.map((slug) => {
      const id = tags.idByKey.get(tagKey(type, slug));
      if (id === undefined) {
        throw new Error(`seedCatalog: artwork "${artworkSlug}" names an unknown ${type} tag "${slug}"`);
      }
      return id;
    });

  const artworks = await upsertAll(payload, "artworks", seedArtworks, (artwork) => artwork.slug, bySlug, (artwork) => ({
    title: artwork.title,
    slug: artwork.slug,
    code: artwork.code,
    alt: artwork.alt,
    description: artwork.description,
    image: artwork.image,
    orientation: artwork.orientation,
    availableSizes: artwork.availableSizes,
    tierCode: artwork.tierCode,
    defaultConfig: artwork.defaultConfig,
    moods: tagIds(artwork.moods, "mood", artwork.slug),
    rooms: tagIds(artwork.rooms, "room", artwork.slug),
    styles: tagIds(artwork.styles, "style", artwork.slug),
    colors: tagIds(artwork.colors, "color", artwork.slug),
    subjects: tagIds(artwork.subjects, "subject", artwork.slug),
    curatorRank: artwork.curatorRank,
    status: "published",
    publishedAt: artwork.publishedAt,
  }));

  const collections = await upsertAll(
    payload,
    "art-collections",
    seedCollections,
    (collection) => collection.slug,
    bySlug,
    (collection) => ({
      title: collection.title,
      slug: collection.slug,
      pointOfView: collection.pointOfView,
      artworks: collection.artworkSlugs.map((slug) => {
        const id = artworks.idByKey.get(slug);
        if (id === undefined) {
          throw new Error(`seedCatalog: collection "${collection.slug}" names an unknown artwork "${slug}"`);
        }
        return id;
      }),
      featured: collection.featured,
      order: collection.order,
      status: "published",
    }),
  );

  // ---- Pricing reference data (06 §4) ----
  const { sizes, frames, mounts, tiers, priceRules, bundleRules } = seedReferenceData;

  const printSizes = await upsertAll(
    payload,
    "print-sizes",
    sizes.map((size, index) => ({ size, order: index + 1 })),
    ({ size }) => size.code,
    byCode,
    ({ size, order }) => ({
      code: size.code,
      shortMm: size.shortMm,
      longMm: size.longMm,
      mountedFrameSizeCode: size.mountedFrameSizeCode,
      sellable: size.sellable,
      order,
    }),
  );

  const frameProfiles = await upsertAll(payload, "frame-profiles", frames, (frame) => frame.code, byCode, (frame) => ({
    code: frame.code,
    skuCode: frame.skuCode,
    name: frame.name,
    faceWidthMm: frame.faceWidthMm,
    rebateMm: frame.rebateMm,
    depthMm: frame.depthMm,
    swatchHex: frame.swatchHex,
    active: frame.active,
    order: frame.order,
  }));

  const mountOptions = await upsertAll(
    payload,
    "mount-options",
    mounts.map((mount, index) => ({ mount, order: index + 1 })),
    ({ mount }) => mount.code,
    byCode,
    ({ mount, order }) => ({
      code: mount.code,
      skuCode: mount.skuCode,
      name: mount.name,
      hex: mount.hex,
      overlapMm: mount.overlapMm,
      active: mount.active,
      order,
    }),
  );

  const pricingTiers = await upsertAll(payload, "pricing-tiers", tiers, (tier) => tier.code, byCode, (tier) => ({
    code: tier.code,
    multiplierBps: tier.multiplierBps,
  }));

  const rules = await upsertAll(
    payload,
    "price-rules",
    priceRules,
    (rule) => priceRuleKey(rule.sizeCode, rule.frameCode, rule.mountCode),
    (row) => priceRuleKey(text(row.sizeCode), text(row.frameCode) || null, text(row.mountCode) || null),
    (rule) => ({
      sizeCode: rule.sizeCode,
      frameCode: rule.frameCode,
      mountCode: rule.mountCode,
      basePriceMinor: rule.basePriceMinor,
      active: rule.active,
    }),
  );

  const wallBundleRules = await upsertAll(
    payload,
    "wall-bundle-rules",
    bundleRules,
    (rule) => String(rule.minFramedPieces),
    (row) => String(row.minFramedPieces),
    (rule) => ({
      name: rule.name,
      minFramedPieces: rule.minFramedPieces,
      discountBps: rule.discountBps,
      active: rule.active,
      startsAt: rule.startsAt,
      endsAt: rule.endsAt,
    }),
  );

  // ---- Delivery zones ----
  const shippingZones = await upsertAll(payload, "shipping-zones", seedShippingZones, (zone) => zone.code, byCode, (zone) => ({
    code: zone.code,
    name: zone.name,
    feeMinor: zone.feeMinor,
    largeItemSurchargeMinor: zone.largeItemSurchargeMinor,
    freeOverMinor: zone.freeOverMinor,
    transitDaysMin: zone.transitDays.min,
    transitDaysMax: zone.transitDays.max,
    codAvailable: zone.codAvailable,
  }));

  // ---- Store mode: `preview`, but only if nobody has ever saved it ----
  // The adapter answers `{}` for a global with no row yet; the Local API would fill in defaults and hide that.
  const stored = (await payload.db.findGlobal({ slug: "store-settings" })) as { id?: unknown };
  const neverSaved = stored.id === undefined || stored.id === null;
  if (neverSaved) {
    await payload.updateGlobal({ slug: "store-settings", data: { mode: "preview" }, depth: 0, overrideAccess: true });
  }

  return {
    tags: tags.counts,
    artworks: artworks.counts,
    "art-collections": collections.counts,
    "print-sizes": printSizes.counts,
    "frame-profiles": frameProfiles.counts,
    "mount-options": mountOptions.counts,
    "pricing-tiers": pricingTiers.counts,
    "price-rules": rules.counts,
    "wall-bundle-rules": wallBundleRules.counts,
    "shipping-zones": shippingZones.counts,
    storeSettings: neverSaved ? "set" : "kept",
  };
}
