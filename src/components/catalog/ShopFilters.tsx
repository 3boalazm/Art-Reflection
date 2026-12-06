import { getLocale, getTranslations } from "next-intl/server";

import { Icon } from "@/components/ui/Icon";
import { Link } from "@/i18n/navigation";
import { toggleOrientation, toggleTag, type ListingResult } from "@/lib/catalog/listing";
import { TAG_TYPES, type Tag, type TagType } from "@/lib/catalog/types";
import { formatNumber } from "@/lib/format";
import type { AppLocale } from "@/lib/types";
import { cn } from "@/lib/ui/cn";

import { shopHref } from "./shop-href";

/**
 * Filters as plain links: each one is the URL of the listing with that
 * filter toggled, so they work without JavaScript, can be shared, and
 * survive the language switch (02 §3). Counts say how many works each
 * choice would leave; a choice that would leave none is shown but inert.
 */
const GROUP_KEY = {
  mood: "groupMood",
  room: "groupRoom",
  style: "groupStyle",
  color: "groupColor",
  subject: "groupSubject",
} as const satisfies Record<TagType, string>;

function Option({
  href,
  label,
  count,
  selected,
  locale,
}: {
  href: string;
  label: string;
  count: number;
  selected: boolean;
  locale: AppLocale;
}) {
  const box = (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-[1.125rem] shrink-0 items-center justify-center rounded-sm border transition-colors duration-(--duration-hover)",
        selected ? "border-ink bg-ink text-ground" : "border-line-strong bg-surface text-transparent group-hover:border-ink",
      )}
    >
      <Icon name="check" className="size-3.5" />
    </span>
  );
  const body = (
    <>
      {box}
      <span className="min-w-0 flex-1">{label}</span>
      <span className="text-ink-2 tabular-nums">{formatNumber(count, locale)}</span>
    </>
  );

  if (count === 0 && !selected) {
    return (
      <span aria-disabled="true" className="flex min-h-11 items-center gap-3 text-[0.9375rem] text-ink-3">
        {body}
      </span>
    );
  }
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "group flex min-h-11 items-center gap-3 text-[0.9375rem] transition-colors duration-(--duration-hover) hover:text-ink",
        selected ? "font-semibold text-ink" : "text-ink-2",
      )}
    >
      {body}
    </Link>
  );
}

export async function ShopFilters({ result, tags }: { result: ListingResult; tags: Tag[] }) {
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("shop");
  const config = await getTranslations("config");
  const nameOf = new Map(tags.map((tag) => [`${tag.type}:${tag.slug}`, tag.name[locale]]));

  return (
    <div className="flex flex-col gap-8">
      {TAG_TYPES.map((type) => {
        const values = result.facets[type];
        if (values.length === 0) {
          return null;
        }
        return (
          <section key={type} aria-label={t(GROUP_KEY[type])}>
            <h3 className="mb-1 text-sm font-semibold text-ink">{t(GROUP_KEY[type])}</h3>
            <ul>
              {values.map((value) => (
                <li key={value.slug}>
                  <Option
                    href={shopHref(toggleTag(result.query, type, value.slug))}
                    label={nameOf.get(`${type}:${value.slug}`) ?? value.slug}
                    count={value.count}
                    selected={value.selected}
                    locale={locale}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <section aria-label={t("groupOrientation")}>
        <h3 className="mb-1 text-sm font-semibold text-ink">{t("groupOrientation")}</h3>
        <ul>
          {result.orientations.map((item) => (
            <li key={item.value}>
              <Option
                href={shopHref(toggleOrientation(result.query, item.value))}
                label={config(item.value)}
                count={item.count}
                selected={item.selected}
                locale={locale}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
