import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { CSSProperties } from "react";

import { ArtworkCard } from "@/components/catalog/ArtworkCard";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Link } from "@/i18n/navigation";
import { defaultFraming } from "@/lib/catalog/framing";
import { getCatalog, getCollection } from "@/lib/catalog/queries";
import { formatNumber } from "@/lib/format";
import { pageMetadata } from "@/lib/seo/metadata";
import type { AppLocale } from "@/lib/types";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const collection = await getCollection(slug);
  if (!collection) {
    return {};
  }
  const t = await getTranslations({ locale, namespace: "metadata" });
  return pageMetadata({
    locale,
    path: `/collections/${collection.slug}`,
    title: t("titleTemplate", { title: collection.title[locale as AppLocale] }),
    description: collection.pointOfView[locale as AppLocale],
  });
}

export default async function CollectionPage({ params }: Props) {
  const { locale: rawLocale, slug } = await params;
  setRequestLocale(rawLocale);
  const locale = rawLocale as AppLocale;
  const collection = await getCollection(slug);
  if (!collection) {
    notFound();
  }
  const catalog = await getCatalog();
  const t = await getTranslations("collections");
  const shop = await getTranslations("shop");
  const countLabel = shop("count", { count: collection.works.length, countText: formatNumber(collection.works.length, locale) });

  return (
    <div className="shell pt-8 md:pt-12">
      <Link
        href="/collections"
        className="motion-rise inline-flex min-h-11 items-center gap-2 text-sm text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink hover:decoration-ink"
      >
        <Icon name="arrow" directional className="size-4 rotate-180" />
        {t("back")}
      </Link>
      <header className="mt-6 max-w-3xl md:mt-10">
        <h1 className="display-lg motion-rise" style={{ "--i": 1 } as CSSProperties}>
          {collection.title[locale]}
        </h1>
        <p className="lede motion-rise mt-4" style={{ "--i": 2 } as CSSProperties}>
          {collection.pointOfView[locale]}
        </p>
        <p className="label-text motion-rise mt-4 tabular-nums" style={{ "--i": 3 } as CSSProperties}>
          {countLabel}
        </p>
      </header>

      <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 sm:gap-y-14 lg:grid-cols-3 xl:grid-cols-4">
        {collection.works.map((artwork, index) => (
          <li key={artwork.slug}>
            <ArtworkCard
              artwork={artwork}
              framing={defaultFraming(artwork, catalog.reference)}
              heading="h2"
              priority={index < 4}
              entrance={index < 4}
              index={index + 4}
            />
          </li>
        ))}
      </ul>

      <div className="motion-reveal mt-20 border-t border-line pt-10">
        <ButtonLink href="/shop" variant="secondary">
          {t("allWorks")}
        </ButtonLink>
      </div>
    </div>
  );
}
