"use client";

import { useLocale, useTranslations } from "next-intl";

import { useCart } from "@/components/commerce/cart-store";
import { Icon } from "@/components/ui/Icon";
import { Link } from "@/i18n/navigation";
import { formatNumber } from "@/lib/format";
import type { AppLocale } from "@/lib/types";

/**
 * The cart link in the header. The count comes from the cart API after the
 * page loads, so cached HTML never carries anyone's cart (CLAUDE.md).
 */
export function CartLink() {
  const t = useTranslations("nav");
  const locale = useLocale() as AppLocale;
  const { view } = useCart();
  const count = view?.count ?? 0;
  const countText = formatNumber(count, locale);

  return (
    <Link
      href="/cart"
      aria-label={t("cartCount", { count, countText })}
      className="relative inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-medium text-ink transition-colors duration-(--duration-hover) hover:text-accent"
    >
      <Icon name="bag" />
      <span className="hidden sm:inline">{t("cart")}</span>
      {count > 0 ? (
        <span
          key={count}
          aria-hidden="true"
          className="motion-tick inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs leading-5 font-semibold text-on-accent tabular-nums"
        >
          {countText}
        </span>
      ) : null}
    </Link>
  );
}
