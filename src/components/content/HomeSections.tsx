import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";

import { ArtworkCard } from "@/components/catalog/ArtworkCard";
import { shopHref } from "@/components/catalog/shop-href";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Link } from "@/i18n/navigation";
import { composeWall } from "@/lib/catalog/compose";
import { defaultFraming } from "@/lib/catalog/framing";
import { EMPTY_QUERY, runListing } from "@/lib/catalog/listing";
import type { Catalog, CollectionWithWorks } from "@/lib/catalog/queries";
import type { ListedArtwork, TagType } from "@/lib/catalog/types";
import { formatLength, formatList, formatNumber, formatPercent } from "@/lib/format";
import type { AppLocale } from "@/lib/types";
import { DEFAULT_WALL_COLOR_HEX } from "@/lib/walls";
import { cn } from "@/lib/ui/cn";

import { ComposedWallView } from "./ComposedWallView";

/** Collections are introduced by three of their works hung in a row. */
const ROW_TEMPLATE = "trio";

const byRank = (works: readonly ListedArtwork[]) => [...works].sort((a, b) => a.curatorRank - b.curatorRank);

/* ---------- Hero ---------- */

export async function HomeHero({ catalog }: { catalog: Catalog }) {
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("home");
  const wall = composeWall("eclectic-5", byRank(catalog.listed), catalog.reference);

  return (
    <section className="shell pt-10 md:pt-16 lg:pt-20">
      <div className="grid gap-y-12 lg:grid-cols-12 lg:items-center lg:gap-x-10">
        {/* The words get their own column, so the wall can hang large beside them and never over them. */}
        <div className="lg:col-span-4">
          <h1 className="display-xl lg:display-lg motion-rise">{t("title")}</h1>
          <p className="lede motion-rise mt-8 max-w-[36ch]" style={{ "--i": 1 } as CSSProperties}>
            {t("lede")}
          </p>
          <div className="motion-rise mt-8 flex flex-wrap items-center gap-x-7 gap-y-3" style={{ "--i": 2 } as CSSProperties}>
            <ButtonLink href="/shop" size="lg">
              {t("ctaShop")}
            </ButtonLink>
            <ButtonLink href="/studio/wall" variant="quiet">
              {t("ctaStudio")}
              <Icon name="arrow" directional className="size-4" />
            </ButtonLink>
          </div>
        </div>
        {wall ? (
          <figure className="m-0 lg:col-span-8">
            <ComposedWallView wall={wall} viewportShare={{ base: 92, lg: 62 }} priority entrance />
            <figcaption className="label-text motion-rise mt-5 text-end" style={{ "--i": 6 } as CSSProperties}>
              {t("heroCaption", { width: formatLength(wall.widthMm, locale) })}
            </figcaption>
          </figure>
        ) : null}
      </div>
    </section>
  );
}

/* ---------- Selected works ---------- */

export async function SelectedWorks({ catalog }: { catalog: Catalog }) {
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("home");
  const works = byRank(catalog.listed).slice(0, 6);
  if (works.length === 0) {
    return null;
  }
  // Three columns that don't share a top edge: the wall of a gallery, not a product grid.
  const offset = ["", "lg:mt-28", "lg:mt-12"];

  return (
    <section aria-labelledby="selected-title" className="shell mt-28 md:mt-44">
      <header className="motion-reveal flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div className="max-w-xl">
          <h2 id="selected-title" className="display-lg">
            {t("selectedTitle")}
          </h2>
          <p className="lede mt-4">{t("selectedLede")}</p>
        </div>
        <ButtonLink href="/shop" variant="quiet">
          {t("selectedAll", { countText: formatNumber(catalog.listed.length, locale) })}
          <Icon name="arrow" directional className="size-4" />
        </ButtonLink>
      </header>
      <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-8 lg:grid-cols-3 lg:gap-x-12">
        {[0, 1, 2].map((column) => (
          <div key={column} className={cn("contents lg:flex lg:flex-col lg:gap-y-20", offset[column])}>
            {works
              .filter((_, index) => index % 3 === column)
              .map((artwork) => (
                <ArtworkCard
                  key={artwork.slug}
                  artwork={artwork}
                  framing={defaultFraming(artwork, catalog.reference)}
                  sizes="(min-width: 1024px) 22vw, 40vw"
                />
              ))}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------- Collections ---------- */

export async function CollectionRows({ catalog, collections }: { catalog: Catalog; collections: CollectionWithWorks[] }) {
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("home");
  const shop = await getTranslations("shop");
  const countLabel = (count: number) => shop("count", { count, countText: formatNumber(count, locale) });
  const featured = collections.filter((collection) => collection.featured).slice(0, 3);
  if (featured.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="collections-title" className="shell mt-28 md:mt-44">
      <header className="motion-reveal max-w-xl">
        <h2 id="collections-title" className="display-lg">
          {t("collectionsTitle")}
        </h2>
        <p className="lede mt-4">{t("collectionsLede")}</p>
      </header>
      <div className="mt-12 flex flex-col gap-20 md:mt-16 md:gap-28">
        {featured.map((collection, row) => {
          const wall = composeWall(ROW_TEMPLATE, collection.works, catalog.reference);
          return (
            <article key={collection.slug} className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-12">
              <div className={cn("motion-reveal lg:col-span-4", row % 2 === 1 && "lg:order-2 lg:col-start-9")}>
                <h3 className="display-md">
                  <Link
                    href={`/collections/${collection.slug}`}
                    className="underline decoration-transparent underline-offset-4 transition-[text-decoration-color] duration-(--duration-hover) hover:decoration-ink"
                  >
                    {collection.title[locale]}
                  </Link>
                </h3>
                <p className="mt-3 max-w-[34ch] text-ink-2">{collection.pointOfView[locale]}</p>
                <p className="label-text mt-4 tabular-nums">
                  {countLabel(collection.works.length)}
                </p>
                <ButtonLink href={`/collections/${collection.slug}`} variant="quiet" className="mt-2">
                  {t("collectionLink")}
                  <Icon name="arrow" directional className="size-4" />
                </ButtonLink>
              </div>
              <div className={cn("bg-tile px-[6%] py-[7%] lg:col-span-8", row % 2 === 1 && "lg:order-1 lg:col-start-1")}>
                {wall ? <ComposedWallView wall={wall} viewportShare={{ base: 80, lg: 52 }} /> : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Wall Studio ---------- */

export async function StudioFeature({ catalog }: { catalog: Catalog }) {
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("home");
  const works = byRank(catalog.listed);
  const wall = composeWall("grid-2x2", works.slice(6), catalog.reference) ?? composeWall("grid-2x2", works, catalog.reference);
  const bundle = [...catalog.reference.bundleRules]
    .filter((rule) => rule.active)
    .sort((a, b) => a.minFramedPieces - b.minFramedPieces)[0];
  const steps = [
    [t("studioStep1Title"), t("studioStep1Body")],
    [t("studioStep2Title"), t("studioStep2Body")],
    [t("studioStep3Title"), t("studioStep3Body")],
  ] as const;

  return (
    <section aria-labelledby="studio-title" className="mt-28 bg-dark text-on-dark md:mt-44">
      <div className="shell grid items-center gap-x-16 gap-y-12 py-20 md:py-28 lg:grid-cols-12">
        {wall ? (
          <div className="motion-reveal lg:col-span-7">
            <ComposedWallView
              wall={wall}
              scene={{ widthMm: wall.widthMm + 900, heightMm: wall.heightMm + 520 }}
              colorHex={DEFAULT_WALL_COLOR_HEX}
              viewportShare={{ base: 92, lg: 52 }}
            />
          </div>
        ) : null}
        <div className="lg:col-span-5">
          <h2 id="studio-title" className="display-lg motion-reveal">
            {t("studioTitle")}
          </h2>
          <p className="motion-reveal mt-5 max-w-[42ch] text-lg leading-relaxed text-on-dark-muted">{t("studioLede")}</p>
          <ol className="mt-10 border-t border-on-dark/15">
            {steps.map(([title, body], index) => (
              <li key={title} className="motion-reveal flex gap-5 border-b border-on-dark/15 py-5">
                <span aria-hidden="true" className="display-sm w-6 shrink-0 text-on-dark-muted tabular-nums">
                  {formatNumber(index + 1, locale)}
                </span>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-[0.9375rem] leading-relaxed text-on-dark-muted">{body}</p>
                </div>
              </li>
            ))}
          </ol>
          {bundle ? (
            <p className="mt-6 text-[0.9375rem] text-on-dark-muted">
              {t("studioBundle", {
                pieces: formatNumber(bundle.minFramedPieces, locale),
                percent: formatPercent(bundle.discountBps, locale),
              })}
            </p>
          ) : null}
          <ButtonLink href="/studio/wall" variant="onDark" size="lg" className="mt-8">
            {t("studioCta")}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

/* ---------- How it's made ---------- */

export async function MadeSection({ catalog }: { catalog: Catalog }) {
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("home");
  const { reference } = catalog;
  const sizes = reference.sizes.filter((size) => size.sellable).map((size) => size.code);
  const frames = reference.frames.filter((frame) => frame.active).sort((a, b) => a.order - b.order);
  const mounts = reference.mounts.filter((mount) => mount.active);

  const items: { title: string; body: string; swatches?: { code: string; hex: string }[] }[] = [
    {
      title: t("madeSizesTitle", { count: sizes.length, countText: formatNumber(sizes.length, locale) }),
      body: t("madeSizesBody", { list: formatList(sizes, locale) }),
    },
    {
      title: t("madeFramesTitle", { count: frames.length, countText: formatNumber(frames.length, locale) }),
      body: t("madeFramesBody", { list: formatList(frames.map((frame) => frame.name[locale]), locale) }),
      swatches: frames.map((frame) => ({ code: frame.code, hex: frame.swatchHex })),
    },
    {
      title: t("madeMountsTitle"),
      body: t("madeMountsBody", { list: formatList(mounts.map((mount) => mount.name[locale]), locale, "or") }),
      swatches: mounts.map((mount) => ({ code: mount.code, hex: mount.hex })),
    },
    { title: t("madeReadyTitle"), body: t("madeReadyBody") },
  ];

  return (
    <section aria-labelledby="made-title" className="shell mt-28 md:mt-44">
      <header className="motion-reveal max-w-xl">
        <h2 id="made-title" className="display-lg">
          {t("madeTitle")}
        </h2>
        <p className="lede mt-4">{t("madeLede")}</p>
      </header>
      <dl className="mt-12 grid border-t border-line sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => (
          <div
            key={item.title}
            className="motion-reveal border-b border-line py-7 sm:pe-8 lg:border-b-0 lg:border-e lg:px-8 lg:first:ps-0 lg:last:border-e-0"
          >
            <dt className="display-sm">{item.title}</dt>
            <dd className="m-0 mt-3 text-[0.9375rem] leading-relaxed text-ink-2">
              {item.body}
              {item.swatches ? (
                <span dir="ltr" aria-hidden="true" className="mt-4 flex gap-2">
                  {item.swatches.map((swatch) => (
                    <span key={swatch.code} className="size-7 border border-line-strong" style={{ backgroundColor: swatch.hex }} />
                  ))}
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ---------- Browse by mood or room ---------- */

const BROWSE: { type: TagType; slug: string; image: string; alt: string }[] = [
  { type: "mood", slug: "calm", image: "calm.webp", alt: "facetCalmAlt" },
  { type: "mood", slug: "warm", image: "warm.webp", alt: "facetWarmAlt" },
  { type: "mood", slug: "bold", image: "bold.webp", alt: "facetBoldAlt" },
  { type: "room", slug: "living-room", image: "living-room.webp", alt: "facetLivingAlt" },
  { type: "room", slug: "bedroom", image: "bedroom.webp", alt: "facetBedroomAlt" },
];

export async function BrowseTiles({ catalog }: { catalog: Catalog }) {
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("home");
  const shop = await getTranslations("shop");
  const countLabel = (count: number) => shop("count", { count, countText: formatNumber(count, locale) });
  const facets = runListing(catalog.listed, EMPTY_QUERY, catalog.tags).facets;

  const tiles = BROWSE.flatMap((entry) => {
    const tag = catalog.tags.find((item) => item.type === entry.type && item.slug === entry.slug);
    const count = facets[entry.type].find((value) => value.slug === entry.slug)?.count ?? 0;
    return tag && count > 0 ? [{ ...entry, name: tag.name[locale], count }] : [];
  });
  if (tiles.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="browse-title" className="mt-28 md:mt-44">
      <header className="shell motion-reveal max-w-none">
        <h2 id="browse-title" className="display-lg">
          {t("browseTitle")}
        </h2>
        <p className="lede mt-4">{t("browseLede")}</p>
      </header>
      <ul className="shell mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 sm:gap-6 lg:grid lg:grid-cols-5 lg:overflow-visible lg:pb-0">
        {tiles.map((tile, index) => (
          <li
            key={`${tile.type}:${tile.slug}`}
            className={cn("motion-reveal w-[62vw] max-w-72 shrink-0 snap-start lg:w-auto lg:max-w-none", index % 2 === 1 && "lg:mt-10")}
          >
            <Link
              href={shopHref({ ...EMPTY_QUERY, tags: { ...EMPTY_QUERY.tags, [tile.type]: [tile.slug] } })}
              className="group block focus-visible:outline-offset-4"
            >
              <div className="relative aspect-[3/4] overflow-hidden bg-surface-sunken">
                <Image
                  src={`/images/facets/${tile.image}`}
                  alt={t(tile.alt)}
                  fill
                  sizes="(min-width: 1024px) 18vw, 62vw"
                  className="object-cover transition-transform duration-(--duration-enter) ease-out group-hover:scale-[1.04]"
                />
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-4">
                <span className="display-sm underline decoration-transparent underline-offset-4 transition-[text-decoration-color] duration-(--duration-hover) group-hover:decoration-ink">
                  {tile.name}
                </span>
                <span className="label-text whitespace-nowrap tabular-nums">
                  {countLabel(tile.count)}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Closing ---------- */

export async function Closing() {
  const t = await getTranslations("home");
  return (
    <section className="shell mt-28 md:mt-44">
      <div className="motion-reveal border-t border-line pt-14 md:pt-20">
        <h2 className="display-xl max-w-[14ch]">{t("closingTitle")}</h2>
        <p className="lede mt-6">{t("closingBody")}</p>
        <div className="mt-9 flex flex-wrap gap-4">
          <ButtonLink href="/shop" size="lg">
            {t("ctaShop")}
          </ButtonLink>
          <ButtonLink href="/studio/wall" variant="secondary" size="lg">
            {t("ctaStudio")}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
