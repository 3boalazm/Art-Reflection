import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";

import { LogoLockup } from "@/components/brand/Logo";
import { Link } from "@/i18n/navigation";
import type { StoreMode } from "@/lib/catalog/types";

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
            className="inline-flex min-h-11 items-center text-ink"
          >
            <LogoLockup script={locale === "ar" ? "arabic" : "latin"} markHeight={30} wordmarkHeight={16} compact />
          </Link>

          <HeaderNav items={items} label={t("primary")} className="hidden lg:block" />

          <div className="flex items-center gap-3 sm:gap-5">
            {/* useSearchParams needs a Suspense boundary to keep the rest of the header static. */}
            <Suspense fallback={null}>
              <LanguageSwitch className="max-lg:hidden" />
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
