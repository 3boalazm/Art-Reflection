"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import { Link, usePathname } from "@/i18n/navigation";

export function LanguageSwitch() {
  const locale = useLocale();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useTranslations("nav");

  // The language switch keeps path and query (02 §4 item 4):
  // `?size=A3` must survive the locale swap, not just the path.
  const query = searchParams.toString();
  const href = query ? `${pathname}?${query}` : pathname;

  return (
    <div
      role="group"
      aria-label={t("language")}
      className="inline-flex min-h-11 overflow-hidden rounded-md border border-line-strong"
    >
      <Link
        href={href}
        locale="en"
        aria-current={locale === "en" ? "true" : undefined}
        className={`flex min-w-11 items-center justify-center px-4 text-sm font-semibold ${
          locale === "en" ? "bg-ink text-ground" : "text-ink-2 hover:text-ink"
        }`}
      >
        {t("langEn")}
      </Link>
      <Link
        href={href}
        locale="ar"
        aria-current={locale === "ar" ? "true" : undefined}
        className={`flex min-w-11 items-center justify-center px-4 text-sm font-semibold ${
          locale === "ar" ? "bg-ink text-ground" : "text-ink-2 hover:text-ink"
        }`}
      >
        {t("langAr")}
      </Link>
    </div>
  );
}
