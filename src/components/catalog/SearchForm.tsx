import Form from "next/form";
import { getLocale, getTranslations } from "next-intl/server";

import { Icon } from "@/components/ui/Icon";
import { serializeListingQuery, type ListingQuery } from "@/lib/catalog/listing";

/**
 * Search is a GET form onto the listing itself, so the query lands in the
 * URL with the filters already chosen (carried as hidden fields).
 */
export async function SearchForm({ query }: { query: ListingQuery }) {
  const locale = await getLocale();
  const t = await getTranslations("shop");
  const carried = new URLSearchParams(serializeListingQuery({ ...query, q: "", page: 1 }));

  return (
    <Form action={`/${locale}/shop`} role="search" className="relative min-w-0 flex-1 sm:max-w-sm">
      {Array.from(carried.entries()).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <label htmlFor="shop-search" className="sr-only">
        {t("searchLabel")}
      </label>
      <input
        id="shop-search"
        key={query.q}
        type="search"
        name="q"
        defaultValue={query.q}
        maxLength={60}
        placeholder={t("searchPlaceholder")}
        autoComplete="off"
        enterKeyHint="search"
        className="h-11 w-full rounded-sm border border-line-strong bg-surface ps-3.5 pe-12 text-base text-ink transition-colors duration-(--duration-hover) placeholder:text-ink-3 hover:border-ink-3 focus:border-ink"
      />
      <button
        type="submit"
        aria-label={t("searchSubmit")}
        className="absolute end-0 top-0 inline-flex size-11 items-center justify-center text-ink-2 transition-colors duration-(--duration-hover) hover:text-ink"
      >
        <Icon name="search" />
      </button>
    </Form>
  );
}
