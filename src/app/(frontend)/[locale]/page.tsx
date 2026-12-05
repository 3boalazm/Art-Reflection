import { getTranslations, setRequestLocale } from "next-intl/server";

import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Hero } from "@/components/content/Hero";
import { Marquee } from "@/components/content/Marquee";
import { RoomsSection } from "@/components/content/RoomsSection";
import { ShopSection } from "@/components/content/ShopSection";
import { Statement } from "@/components/content/Statement";
import { StudioSection } from "@/components/content/StudioSection";
import { SITE_NAME, getSiteUrl } from "@/lib/seo/site-url";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("common");

  // Organization + WebSite structured data on each locale's home (02 §5,
  // CNT-08). Absolute URLs only, from the canonical site URL.
  const siteUrl = getSiteUrl();
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: SITE_NAME,
        url: `${siteUrl}/${locale}`,
        logo: `${siteUrl}/icon.svg`,
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: SITE_NAME,
        url: `${siteUrl}/${locale}`,
        inLanguage: locale,
        publisher: { "@id": `${siteUrl}/#organization` },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-ink focus:px-4 focus:py-3 focus:text-ground"
      >
        {t("skipToContent")}
      </a>
      <SiteHeader />
      <main id="main">
        <Hero />
        <Marquee />
        <StudioSection />
        <Statement />
        <ShopSection />
        <RoomsSection />
      </main>
      <Footer />
    </>
  );
}
