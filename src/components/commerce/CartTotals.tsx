"use client";

import { useLocale, useTranslations } from "next-intl";

import type { CartTotals as Totals } from "@/lib/cart/view";
import { formatMoney } from "@/lib/format";
import type { AppLocale } from "@/lib/types";
import { cn } from "@/lib/ui/cn";

/**
 * The cart's sums as the server computed them. Delivery that is not priced
 * is said in words, never shown as zero or "free", and the total is then
 * labelled as the total before delivery.
 */
export function CartTotals({ totals, className }: { totals: Totals; className?: string }) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const deliveryPending = totals.shippingMinor === null;
  const delivery = deliveryPending ? t("cart.summary.deliveryPending") : formatMoney(totals.shippingMinor ?? 0, locale);
  const totalLabel = deliveryPending ? t("cart.summary.totalBeforeDelivery") : t("cart.summary.total");

  return (
    <dl className={cn("text-[0.9375rem]", className)}>
      <div className="flex items-baseline justify-between gap-6 py-1.5">
        <dt className="text-ink-2">{t("cart.summary.subtotal")}</dt>
        <dd className="tabular-nums">{formatMoney(totals.subtotalMinor, locale)}</dd>
      </div>
      {totals.wallDiscountMinor > 0 ? (
        <div className="flex items-baseline justify-between gap-6 py-1.5">
          <dt className="text-ink-2">{t("cart.summary.wallDiscount")}</dt>
          <dd className="tabular-nums">{formatMoney(-totals.wallDiscountMinor, locale)}</dd>
        </div>
      ) : null}
      <div className="flex items-baseline justify-between gap-6 py-1.5">
        <dt className="text-ink-2">{t("cart.summary.delivery")}</dt>
        <dd className={cn("text-end", deliveryPending ? "max-w-[22ch] text-ink-2" : "tabular-nums")}>{delivery}</dd>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-6 border-t border-line-strong pt-4">
        <dt className="font-semibold">{totalLabel}</dt>
        <dd key={totals.totalMinor} className="display-sm motion-tick tabular-nums">
          {formatMoney(totals.totalMinor, locale)}
        </dd>
      </div>
    </dl>
  );
}
