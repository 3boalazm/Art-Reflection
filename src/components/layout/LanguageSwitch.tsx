"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/ui/cn";

/**
 * One link to the same page in the other language, named in that language
 * (02 §4 item 4). Path and query survive the switch, so a filtered listing
 * or a configured work stays as it was.
 */
export function LanguageSwitch({ className }: { className?: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useTranslations("nav");
  const other = locale === "ar" ? "en" : "ar";

  const query = searchParams.toString();
  const href = query ? `${pathname}?${query}` : pathname;

  return (
    <Link
      href={href}
      locale={other}
      lang={other}
      hrefLang={other}
      className={cn(
        "inline-flex min-h-11 items-center px-1 text-[0.9375rem] font-medium text-ink-2 underline-offset-4 transition-colors duration-(--duration-hover) hover:text-ink hover:underline",
        other === "ar" ? "font-arabic" : "font-latin",
        className,
      )}
    >
      {t("switchLanguage")}
    </Link>
  );
}
