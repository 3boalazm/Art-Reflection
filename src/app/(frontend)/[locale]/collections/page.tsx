import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { CSSProperties } from "react";

import { ComposedWallView } from "@/components/content/ComposedWallView";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Link } from "@/i18n/navigation";
import { composeWall } from "@/lib/catalog/compose";
import { getCatalog, getCollections } from "@/lib/catalog/queries";
import { formatNumber } from "@/lib/format";
import { pageMetadata } from "@/lib/seo/metadata";
import type { AppLocale } from "@/lib/types";

type Props = { params: Promise<{ locale: string }> };

/** Each collection is introduced by three of its works hung in a row. */
const ROW_TEMPLATE = "trio";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });
  return pageMetadata({
    locale,
    path: "/collections",
    title: t("titleTemplate", { title: t("collectionsTitle") }),
    description: t("collectionsDescription"),
  });
}

export default async function CollectionsPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  setRequestLocale(rawLocale);
  const locale = rawLocale as AppLocale;
  const t = await getTranslations("collections");
  const shop = await getTranslations("shop");
  const countLabel = (count: number) => shop("count", { count, countText: formatNumber(count, locale) });
  const [catalog, collections] = await Promise.all([getCatalog(), getCollections()]);

  return (
    <div className="shell pt-12 md:pt-20">
      <header className="max-w-3xl">
        <h1 className="display-lg motion-rise">{t("title")}</h1>
        <p className="lede motion-rise mt-4" style={{ "--i": 1 } as CSSProperties}>
          {t("lede")}
        </p>
      </header>

      <div className="mt-14 flex flex-col gap-20 md:mt-20 md:gap-28">
        {collections.map((collection, row) => {
          const wall = composeWall(ROW_TEMPLATE, collection.works, catalog.reference);
          return (
            <article key={collection.slug} className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-12">
              <div className="bg-tile px-[6%] py-[7%] lg:col-span-8">
                {wall ? (
                  <ComposedWallView wall={wall} viewportShare={{ base: 80, lg: 52 }} priority={row === 0} entrance={row === 0} />
                ) : null}
              </div>
              <div className={row === 0 ? "motion-rise lg:col-span-4" : "motion-reveal lg:col-span-4"} style={{ "--i": 2 } as CSSProperties}>
                <h2 className="display-md">
                  <Link
                    href={`/collections/${collection.slug}`}
                    className="underline decoration-transparent underline-offset-4 transition-[text-decoration-color] duration-(--duration-hover) hover:decoration-ink"
                  >
                    {collection.title[locale]}
                  </Link>
                </h2>
                <p className="mt-3 max-w-[34ch] text-ink-2">{collection.pointOfView[locale]}</p>
                <p className="label-text mt-4 tabular-nums">
                  {countLabel(collection.works.length)}
                </p>
                <ButtonLink href={`/collections/${collection.slug}`} variant="quiet" className="mt-2">
                  {t("view")}
                  <Icon name="arrow" directional className="size-4" />
                </ButtonLink>
              </div>
            </article>
          );
        })}
      </div>

      <div className="motion-reveal mt-20 border-t border-line pt-10">
        <ButtonLink href="/shop" variant="secondary">
          {t("allWorks")}
        </ButtonLink>
      </div>
    </div>
  );
}
