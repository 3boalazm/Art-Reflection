import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { StoreMode } from "@/lib/catalog/types";
import { cn } from "@/lib/ui/cn";

import { CartLink } from "./CartLink";
import { HeaderNav, type NavItem } from "./HeaderNav";
import { LanguageSwitch } from "./LanguageSwitch";
import { MobileMenu } from "./MobileMenu";

/** The line above the header while the store is a preview: said once, plainly, on every page. */
async function PreviewBar() {
  const t = await getTranslations("preview");
  return (
    <div role="note" className="bg-dark text-on-dark">
      <p className="shell py-2 text-[0.8125rem] leading-snug">
        {t("bar")}{" "}
        <Link href="/help#preview" className="font-semibold underline underline-offset-2 hover:text-surface">
          {t("link")}
        </Link>
      </p>
    </div>
  );
}

export async function SiteHeader({ mode }: { mode: StoreMode }) {
  const locale = await getLocale();
  const t = await getTranslations("nav");
  const isArabic = locale === "ar";

  const items: NavItem[] = [
    { href: "/shop", label: t("shop") },
    { href: "/collections", label: t("collections") },
    { href: "/studio/wall", label: t("studio") },
    { href: "/about", label: t("about") },
  ];

  return (
    <>
      {mode === "preview" ? <PreviewBar /> : null}
      <header className="sticky top-0 z-40 border-b border-line bg-ground">
        <div className="shell flex min-h-16 items-center justify-between gap-6">
          <Link
            href="/"
            aria-label={t("home")}
            className={cn(
              "whitespace-nowrap text-[1.375rem] leading-none",
              isArabic ? "font-arabic font-bold" : "font-display font-semibold italic",
            )}
          >
            <span className="text-accent">{t("brandMark")}</span>
            <span>{t("brandRest")}</span>
          </Link>

          <HeaderNav items={items} label={t("primary")} className="hidden lg:block" />

          <div className="flex items-center gap-3 sm:gap-5">
            {/* useSearchParams needs a Suspense boundary to keep the rest of the header static. */}
            <Suspense fallback={null}>
              <LanguageSwitch className="hidden lg:inline-flex" />
            </Suspense>
            <CartLink />
            <Suspense fallback={null}>
              <MobileMenu
                items={[...items, { href: "/help", label: t("help") }]}
                labels={{ menu: t("menuLabel"), close: t("closeMenu"), primary: t("primary") }}
              />
            </Suspense>
          </div>
        </div>
      </header>
    </>
  );
}
