import { getLocale, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { StoreMode } from "@/lib/catalog/types";
import { formatNumber } from "@/lib/format";
import type { AppLocale } from "@/lib/types";
import { cn } from "@/lib/ui/cn";

const LINK =
  "inline-flex min-h-11 items-center text-on-dark-muted underline-offset-4 transition-colors duration-(--duration-hover) hover:text-on-dark hover:underline focus-visible:outline-on-dark";

export async function Footer({ mode }: { mode: StoreMode }) {
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");
  const isArabic = locale === "ar";
  const columns = [
    {
      title: t("explore"),
      links: [
        { href: "/shop", label: nav("shop") },
        { href: "/collections", label: nav("collections") },
        { href: "/studio/wall", label: nav("studio") },
      ],
    },
    {
      title: t("support"),
      links: [
        { href: "/about", label: nav("about") },
        { href: "/help", label: nav("help") },
        { href: "/cart", label: nav("cart") },
      ],
    },
  ];
  // Years are not grouped: 2026, never 2,026.
  const year = formatNumber(new Date().getFullYear(), locale).replace(/[^0-9]/g, "");

  return (
    <footer className="mt-24 bg-dark text-on-dark-muted md:mt-36">
      <div className="shell grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr] md:py-20">
        <div>
          <p
            className={cn(
              "text-on-dark",
              isArabic ? "font-arabic text-4xl font-bold" : "font-display text-5xl font-medium italic",
            )}
          >
            {t("brandFull")}
          </p>
          <p className="mt-4 max-w-[32ch] text-[0.9375rem] leading-relaxed">{t("tagline")}</p>
        </div>

        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="mb-2 text-sm font-semibold text-on-dark">{column.title}</h2>
            <ul>
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={LINK}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-on-dark/15">
        <div className="shell flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-6 text-[0.8125rem]">
          <p>{t("rights", { year })}</p>
          {mode === "preview" ? <p>{t("preview")}</p> : null}
        </div>
      </div>
    </footer>
  );
}
