import { getLocale, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { LanguageSwitch } from "@/components/layout/LanguageSwitch";
import { MobileNav } from "@/components/layout/MobileNav";

export async function SiteHeader() {
  const locale = await getLocale();
  const t = await getTranslations("nav");
  const isArabic = locale === "ar";

  const links = [
    { href: "#shop", label: t("shop") },
    { href: "#studio", label: t("studio") },
    { href: "#rooms", label: t("rooms") },
    { href: "#about", label: t("about") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-transparent bg-ground/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-6 px-6 py-4">
        <Link
          href="/"
          className={`whitespace-nowrap text-xl font-semibold tracking-tight ${
            isArabic ? "font-arabic" : "font-display"
          }`}
        >
          <b className={`font-bold text-accent ${isArabic ? "not-italic" : "italic"}`}>
            {t("brandMark")}
          </b>
          <span>{t("brandRest")}</span>
        </Link>

        <MobileNav menuLabel={t("menuLabel")}>
          <nav aria-label={t("primary")}>
            <ul className="flex flex-col gap-0 text-[0.92rem] text-ink-2 md:flex-row md:gap-6">
              {links.map((link) => (
                <li key={link.href} className="border-b border-line md:border-none">
                  <a
                    href={link.href}
                    className="block py-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent md:py-2"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex flex-col items-stretch gap-3 pt-3 md:flex-row md:items-center md:pt-0">
            <LanguageSwitch />
            <button
              type="button"
              disabled
              aria-disabled="true"
              aria-label={t("cart")}
              className="inline-flex min-h-11 cursor-not-allowed items-center justify-center rounded-md border border-line-strong px-6 text-sm font-semibold text-ink-2 opacity-60"
            >
              {t("cart")}
            </button>
          </div>
        </MobileNav>
      </div>
    </header>
  );
}
