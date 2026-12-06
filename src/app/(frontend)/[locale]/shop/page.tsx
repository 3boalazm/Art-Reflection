import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { CSSProperties } from "react";

import { ActiveFilters } from "@/components/catalog/ActiveFilters";
import { ArtworkCard } from "@/components/catalog/ArtworkCard";
import { FilterSheet } from "@/components/catalog/FilterSheet";
import { Pagination } from "@/components/catalog/Pagination";
import { SearchForm } from "@/components/catalog/SearchForm";
import { ShopFilters } from "@/components/catalog/ShopFilters";
import { SortSelect } from "@/components/catalog/SortSelect";
import { shopHref } from "@/components/catalog/shop-href";
import { ButtonLink } from "@/components/ui/Button";
import { defaultFraming } from "@/lib/catalog/framing";
import { EMPTY_QUERY, SORTS, countActiveFilters, type RawSearchParams, type Sort } from "@/lib/catalog/listing";
import { getListing } from "@/lib/catalog/queries";
import { formatNumber } from "@/lib/format";
import { pageMetadata } from "@/lib/seo/metadata";
import type { AppLocale } from "@/lib/types";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<RawSearchParams> };

const SORT_KEY = {
  curated: "sortCurated",
  newest: "sortNewest",
  "price-asc": "sortPriceAsc",
  "price-desc": "sortPriceDesc",
} as const satisfies Record<Sort, string>;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });
  const { result } = await getListing(await searchParams);
  // A filtered or paged listing is the same page for search engines: canonical to the plain one.
  const plain = countActiveFilters(result.query) === 0 && result.page === 1 && result.query.sort === EMPTY_QUERY.sort;
  return pageMetadata({
    locale,
    path: "/shop",
    title: t("titleTemplate", { title: t("shopTitle") }),
    description: t("shopDescription"),
    index: plain,
  });
}

export default async function ShopPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("shop");
  const common = await getTranslations("common");
  const { catalog, result } = await getListing(await searchParams);
  const active = countActiveFilters(result.query);
  const countText = formatNumber(result.total, locale as AppLocale);

  const filters = <ShopFilters result={result} tags={catalog.tags} />;
  const sortOptions = SORTS.map((sort) => ({
    value: sort,
    label: t(SORT_KEY[sort]),
    href: shopHref({ ...result.query, sort, page: 1 }),
  }));

  return (
    <div className="shell pt-12 md:pt-20">
      <header className="max-w-3xl">
        <h1 className="display-lg motion-rise">{t("title")}</h1>
        <p className="lede motion-rise mt-4" style={{ "--i": 1 } as CSSProperties}>
          {t("lede")}
        </p>
      </header>

      <div className="motion-rise mt-10 flex flex-wrap items-center gap-3 md:mt-14" style={{ "--i": 2 } as CSSProperties}>
        <SearchForm query={result.query} />
        <div className="ms-auto flex flex-wrap items-center gap-3">
          <FilterSheet
            labels={{
              open: active > 0 ? t("filtersActive", { countText: formatNumber(active, locale as AppLocale) }) : t("filters"),
              title: t("filters"),
              close: common("close"),
              done: t("showResults"),
            }}
          >
            {filters}
          </FilterSheet>
          <SortSelect label={t("sortLabel")} value={result.query.sort} options={sortOptions} />
        </div>
      </div>

      <div className="mt-8 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-14">
        <aside aria-label={t("filters")} className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pe-2 pb-8">{filters}</div>
        </aside>

        <section aria-labelledby="results-count">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <p id="results-count" role="status" className="text-sm font-medium text-ink-2 tabular-nums">
              {t("count", { count: result.total, countText })}
            </p>
            <ActiveFilters query={result.query} tags={catalog.tags} />
          </div>

          {result.items.length === 0 ? (
            <div className="border-t border-line py-20">
              <h2 className="display-md">{t("emptyTitle")}</h2>
              <p className="lede mt-3">{t("emptyBody")}</p>
              <ButtonLink href={shopHref({ ...EMPTY_QUERY, sort: result.query.sort })} variant="secondary" className="mt-8">
                {t("emptyCta")}
              </ButtonLink>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 sm:gap-y-14 xl:grid-cols-3">
              {result.items.map((artwork, index) => (
                <li key={artwork.slug}>
                  <ArtworkCard
                    artwork={artwork}
                    framing={defaultFraming(artwork, catalog.reference)}
                    heading="h2"
                    priority={index < 3}
                    entrance={index < 6}
                    index={index + 3}
                    sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 28vw, 40vw"
                  />
                </li>
              ))}
            </ul>
          )}

          <Pagination query={result.query} page={result.page} pageCount={result.pageCount} />
        </section>
      </div>
    </div>
  );
}
