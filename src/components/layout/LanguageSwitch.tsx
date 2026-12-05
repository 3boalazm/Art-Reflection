"use client";

import { useLocale, useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";

export function LanguageSwitch() {
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("nav");

  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex min-h-11 overflow-hidden rounded-md border border-line-strong"
    >
      <Link
        href={pathname}
        locale="en"
        aria-current={locale === "en" ? "true" : undefined}
        className={`flex min-w-11 items-center justify-center px-4 text-sm font-semibold ${
          locale === "en" ? "bg-ink text-ground" : "text-ink-2 hover:text-ink"
        }`}
      >
        {t("langEn")}
      </Link>
      <Link
        href={pathname}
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
