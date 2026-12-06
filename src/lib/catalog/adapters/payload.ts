import config from "@payload-config";
import { getPayload } from "payload";

import type {
  ArtCollection as ArtCollectionRow,
  Artwork as ArtworkRow,
  FrameProfile as FrameProfileRow,
  MountOption as MountOptionRow,
  PriceRule as PriceRuleRow,
  PricingTier as PricingTierRow,
  PrintSize as PrintSizeRow,
  ShippingZone as ShippingZoneRow,
  Tag as TagRow,
  WallBundleRule as WallBundleRuleRow,
} from "@/payload-types";
import { seedReferenceData } from "@/lib/pricing/seed-reference";
import type {
  FrameProfile,
  MountOption,
  PriceRule,
  PricingTier,
  PrintSize,
  ReferenceData,
  WallBundleRule,
} from "@/lib/pricing/types";
import type { ShippingZone } from "@/lib/shipping/types";

import type { CatalogRepository, CatalogSnapshot } from "../port";
import { TAG_TYPES, type ArtCollection, type Artwork, type StoreMode, type Tag, type TagType } from "../types";

/**
 * The catalog as staff keep it in Payload (06 §3, §4), mapped into the
 * app's own shapes. Reads go through the Local API with `overrideAccess`:
 * the collections are closed to the public, and what the storefront may see
 * is decided here - published works, published collections and active
 * reference rows only.
 *
 * The mapping is a set of small pure functions over Payload's generated row
 * types, so a column rename is a type error here and nowhere else.
 */

// ---- Pure mapping ----

type Ref<T extends { id: number }> = number | T;

const idOf = <T extends { id: number }>(ref: Ref<T>): number => (typeof ref === "number" ? ref : ref.id);

/** Payload returns timestamps as ISO strings; this pins the format the app's types promise. */
const toIso = (value: string): string => new Date(value).toISOString();
const toIsoOrNull = (value: null | string | undefined): string | null => (value ? toIso(value) : null);

/** An emptied optional text field can come back as `""`; the app's types say `null`. */
const codeOrNull = (value: null | string | undefined): string | null => (value ? value : null);

const isTagType = (value: string): value is TagType => (TAG_TYPES as readonly string[]).includes(value);

export function toTag(row: TagRow): Tag | null {
  if (!isTagType(row.type)) {
    return null;
  }
  return { type: row.type, slug: row.slug, name: { en: row.name.en, ar: row.name.ar }, order: row.order };
}

/** Taxonomy order: by type as `TAG_TYPES` lists them, then each type's own order. */
export function sortTags(tags: Tag[]): Tag[] {
  return [...tags].sort(
    (a, b) =>
      TAG_TYPES.indexOf(a.type) - TAG_TYPES.indexOf(b.type) || a.order - b.order || a.slug.localeCompare(b.slug),
  );
}

type TagIndex = Map<number, Tag>;

/** Relationship ids to slugs, keeping the stored order. Inactive tags and tags of another type drop out. */
export function tagSlugs(refs: Ref<TagRow>[] | null | undefined, type: TagType, tagsById: TagIndex): string[] {
  const slugs: string[] = [];
  for (const ref of refs ?? []) {
    const tag = tagsById.get(idOf(ref));
    if (tag && tag.type === type) {
      slugs.push(tag.slug);
    }
  }
  return slugs;
}

const stringsOf = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

export function toArtwork(row: ArtworkRow, tagsById: TagIndex): Artwork {
  return {
    slug: row.slug,
    code: row.code,
    title: { en: row.title.en, ar: row.title.ar },
    alt: { en: row.alt.en, ar: row.alt.ar },
    description: { en: row.description.en, ar: row.description.ar },
    image: {
      src: row.image.src,
      width: row.image.width,
      height: row.image.height,
      swatchHex: row.image.swatchHex,
    },
    orientation: row.orientation === "landscape" ? "landscape" : "portrait",
    availableSizes: stringsOf(row.availableSizes),
    tierCode: row.tierCode,
    defaultConfig: {
      size: row.defaultConfig.size,
      frame: codeOrNull(row.defaultConfig.frame),
      mount: codeOrNull(row.defaultConfig.mount),
    },
    moods: tagSlugs(row.moods, "mood", tagsById),
    rooms: tagSlugs(row.rooms, "room", tagsById),
    styles: tagSlugs(row.styles, "style", tagsById),
    colors: tagSlugs(row.colors, "color", tagsById),
    subjects: tagSlugs(row.subjects, "subject", tagsById),
    curatorRank: row.curatorRank,
    // A published work without a publish date sorts by when it was created.
    publishedAt: toIso(row.publishedAt ?? row.createdAt),
  };
}

/** Artwork ids to slugs in the collection's own order. Works that are not published drop out. */
export function toArtCollection(row: ArtCollectionRow, publishedSlugsById: Map<number, string>): ArtCollection {
  const artworkSlugs: string[] = [];
  for (const ref of row.artworks ?? []) {
    const slug = publishedSlugsById.get(idOf(ref));
    if (slug) {
      artworkSlugs.push(slug);
    }
  }
  return {
    slug: row.slug,
    title: { en: row.title.en, ar: row.title.ar },
    pointOfView: { en: row.pointOfView.en, ar: row.pointOfView.ar },
    artworkSlugs,
    featured: row.featured === true,
    order: row.order,
  };
}

export const toPrintSize = (row: PrintSizeRow): PrintSize => ({
  code: row.code,
  shortMm: row.shortMm,
  longMm: row.longMm,
  mountedFrameSizeCode: codeOrNull(row.mountedFrameSizeCode),
  sellable: row.sellable === true,
});

export const toFrameProfile = (row: FrameProfileRow): FrameProfile => ({
  code: row.code,
  skuCode: row.skuCode,
  name: { en: row.name.en, ar: row.name.ar },
  faceWidthMm: row.faceWidthMm,
  rebateMm: row.rebateMm,
  depthMm: row.depthMm,
  swatchHex: row.swatchHex,
  active: row.active === true,
  order: row.order,
});

export const toMountOption = (row: MountOptionRow): MountOption => ({
  code: row.code,
  skuCode: row.skuCode,
  name: { en: row.name.en, ar: row.name.ar },
  hex: row.hex,
  overlapMm: row.overlapMm,
  active: row.active === true,
});

export const toPricingTier = (row: PricingTierRow): PricingTier => ({
  code: row.code,
  multiplierBps: row.multiplierBps,
});

export const toPriceRule = (row: PriceRuleRow): PriceRule => ({
  sizeCode: row.sizeCode,
  frameCode: codeOrNull(row.frameCode),
  mountCode: codeOrNull(row.mountCode),
  basePriceMinor: row.basePriceMinor,
  active: row.active === true,
});

export const toWallBundleRule = (row: WallBundleRuleRow): WallBundleRule => ({
  name: row.name,
  minFramedPieces: row.minFramedPieces,
  discountBps: row.discountBps,
  active: row.active === true,
  startsAt: toIsoOrNull(row.startsAt),
  endsAt: toIsoOrNull(row.endsAt),
});

export const toShippingZone = (row: ShippingZoneRow): ShippingZone => ({
  code: row.code,
  name: { en: row.name.en, ar: row.name.ar },
  feeMinor: row.feeMinor,
  largeItemSurchargeMinor: row.largeItemSurchargeMinor,
  freeOverMinor: row.freeOverMinor ?? null,
  transitDays: { min: row.transitDaysMin, max: row.transitDaysMax },
  codAvailable: row.codAvailable === true,
});

/** Anything but an explicit `live` is `preview`: the mode that never takes a payment is the safe reading. */
export const toStoreMode = (mode: unknown): StoreMode => (mode === "live" ? "live" : "preview");

// ---- Loading ----

/** The catalog is small (06 §16): every list is read whole, in one query each. */
const ALL = { depth: 0, overrideAccess: true, pagination: false } as const;
const ACTIVE = { active: { equals: true } } as const;
const PUBLISHED = { status: { equals: "published" } } as const;

export const payloadCatalogRepository: CatalogRepository = {
  async loadSnapshot(): Promise<CatalogSnapshot> {
    const payload = await getPayload({ config });

    const [
      artworkRows,
      tagRows,
      collectionRows,
      sizeRows,
      frameRows,
      mountRows,
      tierRows,
      priceRuleRows,
      bundleRuleRows,
      zoneRows,
      storeSettings,
    ] = await Promise.all([
      payload.find({ ...ALL, collection: "artworks", sort: "code", where: PUBLISHED }),
      payload.find({ ...ALL, collection: "tags", where: ACTIVE }),
      payload.find({ ...ALL, collection: "art-collections", sort: ["order", "id"], where: PUBLISHED }),
      payload.find({ ...ALL, collection: "print-sizes", sort: ["order", "id"] }),
      payload.find({ ...ALL, collection: "frame-profiles", sort: ["order", "id"], where: ACTIVE }),
      payload.find({ ...ALL, collection: "mount-options", sort: ["order", "id"], where: ACTIVE }),
      payload.find({ ...ALL, collection: "pricing-tiers", sort: "id" }),
      payload.find({ ...ALL, collection: "price-rules", sort: "id", where: ACTIVE }),
      payload.find({ ...ALL, collection: "wall-bundle-rules", sort: ["minFramedPieces", "id"], where: ACTIVE }),
      payload.find({ ...ALL, collection: "shipping-zones", sort: "id" }),
      payload.findGlobal({ slug: "store-settings", depth: 0, overrideAccess: true }),
    ]);

    const tagsById: TagIndex = new Map();
    for (const row of tagRows.docs) {
      const tag = toTag(row);
      if (tag) {
        tagsById.set(row.id, tag);
      }
    }

    const publishedSlugsById = new Map(artworkRows.docs.map((row) => [row.id, row.slug]));

    const reference: ReferenceData = {
      sizes: sizeRows.docs.map(toPrintSize),
      frames: frameRows.docs.map(toFrameProfile),
      mounts: mountRows.docs.map(toMountOption),
      tiers: tierRows.docs.map(toPricingTier),
      priceRules: priceRuleRows.docs.map(toPriceRule),
      bundleRules: bundleRuleRows.docs.map(toWallBundleRule),
      // Rounding steps are not staff-editable yet (06 §15 `pricing-settings`): one definition, shared with the seed.
      settings: seedReferenceData.settings,
    };

    return {
      artworks: artworkRows.docs.map((row) => toArtwork(row, tagsById)),
      tags: sortTags(Array.from(tagsById.values())),
      collections: collectionRows.docs.map((row) => toArtCollection(row, publishedSlugsById)),
      reference,
      shippingZones: zoneRows.docs.map(toShippingZone),
      settings: { mode: toStoreMode(storeSettings.mode) },
    };
  },
};
