import { getLocale, getTranslations } from "next-intl/server";

import { Icon } from "@/components/ui/Icon";
import { Link } from "@/i18n/navigation";
import {
  EMPTY_QUERY,
  countActiveFilters,
  toggleOrientation,
  toggleTag,
  type ListingQuery,
} from "@/lib/catalog/listing";
import { TAG_TYPES, type Tag } from "@/lib/catalog/types";
import type { AppLocale } from "@/lib/types";

import { shopHref } from "./shop-href";

/** What is narrowing the listing right now, each removable on its own. */
export async function ActiveFilters({ query, tags }: { query: ListingQuery; tags: Tag[] }) {
  if (countActiveFilters(query) === 0) {
    return null;
  }
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("shop");
  const config = await getTranslations("config");
  const nameOf = new Map(tags.map((tag) => [`${tag.type}:${tag.slug}`, tag.name[locale]]));

  const chips: { key: string; label: string; href: string }[] = [];
  if (query.q) {
    chips.push({ key: "q", label: t("searchChip", { query: query.q }), href: shopHref({ ...query, q: "", page: 1 }) });
  }
  for (const type of TAG_TYPES) {
    for (const slug of query.tags[type]) {
      chips.push({
        key: `${type}:${slug}`,
        label: nameOf.get(`${type}:${slug}`) ?? slug,
        href: shopHref(toggleTag(query, type, slug)),
      });
    }
  }
  for (const value of query.orientation) {
    chips.push({ key: `o:${value}`, label: config(value), href: shopHref(toggleOrientation(query, value)) });
  }

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("activeFilters")}>
      {chips.map((chip) => (
        <Link
          key={chip.key}
          href={chip.href}
          scroll={false}
          aria-label={t("removeFilter", { name: chip.label })}
          className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-line-strong bg-surface ps-3.5 pe-2.5 text-sm font-medium text-ink transition-colors duration-(--duration-hover) hover:border-ink"
        >
          <bdi>{chip.label}</bdi>
          <Icon name="close" className="size-4 text-ink-2" />
        </Link>
      ))}
      <Link
        href={shopHref({ ...EMPTY_QUERY, sort: query.sort })}
        scroll={false}
        className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
      >
        {t("clearAll")}
      </Link>
    </div>
  );
}
