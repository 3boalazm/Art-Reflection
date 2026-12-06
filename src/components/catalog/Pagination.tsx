import { getLocale, getTranslations } from "next-intl/server";

import { Icon } from "@/components/ui/Icon";
import { Link } from "@/i18n/navigation";
import type { ListingQuery } from "@/lib/catalog/listing";
import { formatNumber } from "@/lib/format";
import type { AppLocale } from "@/lib/types";
import { cn } from "@/lib/ui/cn";

import { shopHref } from "./shop-href";

const CELL =
  "inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-sm px-3 text-[0.9375rem] font-medium transition-colors duration-(--duration-hover)";

export async function Pagination({ query, page, pageCount }: { query: ListingQuery; page: number; pageCount: number }) {
  if (pageCount <= 1) {
    return null;
  }
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("shop");
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1);
  const hrefOf = (target: number) => shopHref({ ...query, page: target });

  return (
    <nav aria-label={t("pagination")} className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
      {page > 1 ? (
        <Link href={hrefOf(page - 1)} rel="prev" className={cn(CELL, "text-ink hover:bg-surface-sunken")}>
          <Icon name="arrow" directional className="size-4 rotate-180 rtl:rotate-0 rtl:scale-x-100" />
          {t("previous")}
        </Link>
      ) : (
        <span aria-disabled="true" className={cn(CELL, "text-ink-3")}>
          {t("previous")}
        </span>
      )}
      <ol className="flex items-center gap-1">
        {pages.map((target) => (
          <li key={target}>
            <Link
              href={hrefOf(target)}
              aria-label={t("goToPage", { page: formatNumber(target, locale) })}
              aria-current={target === page ? "page" : undefined}
              className={cn(CELL, "tabular-nums", target === page ? "bg-ink text-ground" : "text-ink hover:bg-surface-sunken")}
            >
              {formatNumber(target, locale)}
            </Link>
          </li>
        ))}
      </ol>
      {page < pageCount ? (
        <Link href={hrefOf(page + 1)} rel="next" className={cn(CELL, "text-ink hover:bg-surface-sunken")}>
          {t("next")}
          <Icon name="arrow" directional className="size-4" />
        </Link>
      ) : (
        <span aria-disabled="true" className={cn(CELL, "text-ink-3")}>
          {t("next")}
        </span>
      )}
    </nav>
  );
}
