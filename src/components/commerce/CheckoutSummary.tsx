"use client";

import { useLocale, useTranslations } from "next-intl";

import { describeConfig } from "@/components/product/describe-config";
import type { CartLineView, CartView } from "@/lib/cart/view";
import { formatMoney, formatNumber, formatPercent } from "@/lib/format";
import type { AppLocale } from "@/lib/types";

import { isolateName, sectionCart } from "./cart-sections";
import { CartTotals } from "./CartTotals";
import { LineThumb } from "./LineThumb";

function SummaryLine({ line }: { line: CartLineView }) {
  const t = useTranslations();
  const configText = useTranslations("config");
  const locale = useLocale() as AppLocale;

  const title = line.title?.[locale] ?? t("cart.unnamedWork");
  const summary = describeConfig(configText, locale, {
    size: line.config.size,
    frameName: line.frameName,
    mountName: line.mountName,
  });

  return (
    <li className="flex gap-3 border-t border-line py-3">
      <LineThumb
        size="sm"
        image={line.image}
        alt={line.alt?.[locale] ?? title}
        resolved={line.resolved}
        frameHex={line.frameSwatchHex}
        mountHex={line.mountHex}
      />
      <div className="min-w-0 flex-1">
        <p className="text-[0.9375rem] font-medium">{title}</p>
        <p className="label-text">{summary}</p>
        <p className="label-text tabular-nums">
          {t("checkout.summary.quantity", { countText: formatNumber(line.quantity, locale) })}
        </p>
      </div>
      {line.available ? (
        // Before any wall discount, which has its own row under the wall.
        <p className="text-[0.9375rem] tabular-nums">{formatMoney(line.lineSubtotalMinor, locale)}</p>
      ) : (
        <p className="text-sm font-semibold text-error">{t("cart.unavailable.label")}</p>
      )}
    </li>
  );
}

/**
 * What the request will contain, as the server last priced it: every piece,
 * each wall with its discount, and the totals. Read-only; changes are made
 * in the cart.
 */
export function CheckoutSummary({ view }: { view: CartView }) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const { singles, walls } = sectionCart(view);

  return (
    <div>
      {singles.length > 0 ? (
        <ul className="border-b border-line">
          {singles.map((line) => (
            <SummaryLine key={line.id} line={line} />
          ))}
        </ul>
      ) : null}

      {walls.map(({ group, lines }) => {
        const name = group.name.trim() || t("cart.wallFallbackName");
        return (
          <section key={group.id} className="border-b border-line pb-3">
            <h3 className="pt-4 pb-2 text-sm font-semibold">
              {t("checkout.summary.wall", { name: isolateName(name) })}
            </h3>
            <ul>
              {lines.map((line) => (
                <SummaryLine key={line.id} line={line} />
              ))}
            </ul>
            {group.discountMinor > 0 ? (
              <p className="flex items-baseline justify-between gap-6 border-t border-line pt-3 text-[0.9375rem]">
                <span className="text-ink-2">
                  {t("cart.wallDiscount", { percent: formatPercent(group.discountBps, locale) })}
                </span>
                <span className="tabular-nums">{formatMoney(-group.discountMinor, locale)}</span>
              </p>
            ) : null}
          </section>
        );
      })}

      <CartTotals totals={view.totals} className="mt-4" />
    </div>
  );
}
