import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ArtworkCard } from "@/components/catalog/ArtworkCard";
import { shopHref } from "@/components/catalog/shop-href";
import { ArtworkConfigurator, type ConfigOption } from "@/components/product/ArtworkConfigurator";
import { Link } from "@/i18n/navigation";
import { defaultFraming } from "@/lib/catalog/framing";
import { EMPTY_QUERY } from "@/lib/catalog/listing";
import { getArtwork, getRelated } from "@/lib/catalog/queries";
import { toArtworkRef } from "@/lib/catalog/refs";
import { TAG_TYPES, tagSlugsOf } from "@/lib/catalog/types";
import { listConfigurations, normalizeConfig } from "@/lib/pricing/resolve";
import type { PartialConfig } from "@/lib/pricing/types";
import { pageMetadata } from "@/lib/seo/metadata";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { SITE_NAME, getSiteUrl } from "@/lib/seo/site-url";
import type { AppLocale } from "@/lib/types";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const single = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** `?frame=none` is an explicit "no frame"; a missing parameter falls back to the work's default. */
function readConfig(params: Record<string, string | string[] | undefined>): PartialConfig {
  const read = (key: string) => {
    const value = single(params[key]);
    return value === undefined ? undefined : value.toLowerCase() === "none" ? null : value;
  };
  return { size: read("size"), frame: read("frame"), mount: read("mount") };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const found = await getArtwork(slug);
  if (!found) {
    return {};
  }
  const t = await getTranslations({ locale, namespace: "metadata" });
  const { artwork } = found;
  return pageMetadata({
    locale,
    path: `/art/${artwork.slug}`,
    title: t("titleTemplate", { title: artwork.title[locale as AppLocale] }),
    description: artwork.description[locale as AppLocale],
    image: {
      url: artwork.image.src,
      width: artwork.image.width,
      height: artwork.image.height,
      alt: artwork.alt[locale as AppLocale],
    },
  });
}

export default async function ArtworkPage({ params, searchParams }: Props) {
  const { locale: rawLocale, slug } = await params;
  setRequestLocale(rawLocale);
  const locale = rawLocale as AppLocale;
  const found = await getArtwork(slug);
  if (!found) {
    notFound();
  }
  const { artwork, catalog } = found;
  const t = await getTranslations("artwork");
  const shopLabel = (await getTranslations("nav"))("shop");

  const ref = toArtworkRef(artwork);
  const options: ConfigOption[] = listConfigurations(ref, catalog.reference).map((entry) => ({
    config: entry.config,
    outer: entry.resolved.outer,
    print: entry.resolved.print,
    window: entry.resolved.window,
    faceWidthMm: entry.resolved.faceWidthMm,
    depthMm: entry.resolved.depthMm,
    mountBorder: entry.resolved.mountBorder,
    unitPriceMinor: entry.unitPriceMinor,
  }));
  const initialConfig = normalizeConfig(ref, readConfig(await searchParams), artwork.defaultConfig, catalog.reference);
  const related = await getRelated(artwork, 4);

  const tagLinks = TAG_TYPES.flatMap((type) =>
    tagSlugsOf(artwork, type).flatMap((tagSlug) => {
      const tag = catalog.tags.find((item) => item.type === type && item.slug === tagSlug);
      return tag
        ? [
            {
              key: `${type}:${tagSlug}`,
              label: tag.name[locale],
              href: shopHref({ ...EMPTY_QUERY, tags: { ...EMPTY_QUERY.tags, [type]: [tagSlug] } }),
            },
          ]
        : [];
    }),
  );

  // Described as a work, without an offer: preview prices are placeholders, not a published price.
  const siteUrl = getSiteUrl();
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "VisualArtwork",
    name: artwork.title[locale],
    description: artwork.description[locale],
    image: `${siteUrl}${artwork.image.src}`,
    url: `${siteUrl}/${locale}/art/${artwork.slug}`,
    inLanguage: locale,
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: `${siteUrl}/${locale}` },
  };

  const intro = (
    <>
      <nav aria-label={t("breadcrumb")} className="motion-rise mb-5 text-sm text-ink-2">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/shop" className="underline decoration-line-strong underline-offset-4 hover:text-ink hover:decoration-ink">
              {shopLabel}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink">
            {artwork.title[locale]}
          </li>
        </ol>
      </nav>
      <h1 className="display-lg motion-rise" style={{ animationDelay: "70ms" }}>
        {artwork.title[locale]}
      </h1>
      <p className="label-text motion-rise mt-3" style={{ animationDelay: "140ms" }}>
        {t("code", { code: artwork.code })}
      </p>
      <p className="lede motion-rise mt-5 max-w-[52ch]" style={{ animationDelay: "210ms" }}>
        {artwork.description[locale]}
      </p>
    </>
  );

  const outro =
    tagLinks.length > 0 ? (
      <section aria-labelledby="similar-tags" className="mt-10">
        <h2 id="similar-tags" className="mb-3 text-sm font-semibold">
          {t("tags")}
        </h2>
        <ul className="flex flex-wrap gap-2">
          {tagLinks.map((tag) => (
            <li key={tag.key}>
              <Link
                href={tag.href}
                className="inline-flex min-h-11 items-center rounded-sm border border-line-strong px-3.5 text-sm text-ink-2 transition-colors duration-(--duration-hover) hover:border-ink hover:text-ink"
              >
                {tag.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
      <ArtworkConfigurator
        artwork={{ slug: artwork.slug, title: artwork.title, alt: artwork.alt, image: artwork.image }}
        options={options}
        frames={catalog.reference.frames
          .filter((frame) => frame.active)
          .sort((a, b) => a.order - b.order)
          .map((frame) => ({ code: frame.code, name: frame.name, hex: frame.swatchHex }))}
        mounts={catalog.reference.mounts
          .filter((mount) => mount.active)
          .map((mount) => ({ code: mount.code, name: mount.name, hex: mount.hex }))}
        initialConfig={initialConfig}
        mode={catalog.settings.mode}
        intro={intro}
        outro={outro}
      />

      {related.length > 0 ? (
        <section aria-labelledby="related-title" className="shell mt-24 md:mt-36">
          <h2 id="related-title" className="display-md motion-reveal mb-8 md:mb-12">
            {t("relatedTitle")}
          </h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
            {related.map((item, index) => (
              <li key={item.slug}>
                <ArtworkCard artwork={item} framing={defaultFraming(item, catalog.reference)} index={index} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
