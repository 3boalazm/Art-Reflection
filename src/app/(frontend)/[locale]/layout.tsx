import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Sans, IBM_Plex_Sans_Arabic } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { routing } from "@/i18n/routing";
import { getStoreMode } from "@/lib/catalog/queries";
import {
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_WIDTH,
  defaultOgImagePath,
  SITE_NAME,
  getSiteUrl,
} from "@/lib/seo/site-url";

import "../../../styles/globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["italic"],
  variable: "--font-fraunces",
  display: "swap",
});

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-sans",
  display: "swap",
});

const plexSansArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-sans-arabic",
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/**
 * Per-locale metadata (02 §5, CNT-08): canonical + hreflang alternates
 * built from the canonical URL, Open Graph with the locale's og:locale,
 * and a large-image Twitter card. Titles/descriptions come from the
 * locale's own messages, never the other language's.
 *
 * WARNING: this is the HOME page's metadata (home canonical/title). Every
 * new page template MUST export its own `generateMetadata` overriding
 * title, description, canonical/alternates and OG fields — inheriting the
 * home canonical on e.g. a product page would point crawlers at `/en`.
 * (Review round 2, P1-when-pages-land.)
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({ locale, namespace: "metadata" });
  const siteUrl = getSiteUrl();
  const title = t("homeTitle");
  const description = t("homeDescription");
  const otherLocale = locale === "ar" ? "en" : "ar";

  return {
    metadataBase: new URL(siteUrl),
    title,
    description,
    alternates: {
      canonical: `/${locale}`,
      languages: {
        en: "/en",
        ar: "/ar",
        "x-default": `/${routing.defaultLocale}`,
      },
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: `/${locale}`,
      locale: locale === "ar" ? "ar_EG" : "en_US",
      alternateLocale: otherLocale === "ar" ? "ar_EG" : "en_US",
      images: [
        {
          url: defaultOgImagePath(locale),
          width: DEFAULT_OG_IMAGE_WIDTH,
          height: DEFAULT_OG_IMAGE_HEIGHT,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [defaultOgImagePath(locale)],
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const [messages, common, mode] = await Promise.all([
    getMessages(),
    getTranslations({ locale, namespace: "common" }),
    getStoreMode(),
  ]);
  const dir = locale === "ar" ? "rtl" : "ltr";
  const skipLabel = common("skipToContent");

  return (
    <html
      lang={locale}
      dir={dir}
      data-scroll-behavior="smooth"
      className={`${fraunces.variable} ${plexSans.variable} ${plexSansArabic.variable}`}
    >
      <body className={locale === "ar" ? "font-arabic" : "font-latin"}>
        <NextIntlClientProvider messages={messages}>
          <a
            href="#main"
            className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:start-4 focus-visible:top-4 focus-visible:z-50 focus-visible:rounded-sm focus-visible:bg-dark focus-visible:px-4 focus-visible:py-3 focus-visible:text-on-dark"
          >
            {skipLabel}
          </a>
          <SiteHeader mode={mode} />
          <main id="main" tabIndex={-1} className="outline-none">
            {children}
          </main>
          <Footer mode={mode} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
