import { setRequestLocale } from "next-intl/server";

import {
  BrowseTiles,
  Closing,
  CollectionRows,
  HomeHero,
  MadeSection,
  SelectedWorks,
  StudioFeature,
} from "@/components/content/HomeSections";
import { getCatalog, getCollections } from "@/lib/catalog/queries";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { SITE_NAME, getSiteUrl } from "@/lib/seo/site-url";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [catalog, collections] = await Promise.all([getCatalog(), getCollections()]);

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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
      <HomeHero catalog={catalog} />
      <SelectedWorks catalog={catalog} />
      <CollectionRows catalog={catalog} collections={collections} />
      <StudioFeature catalog={catalog} />
      <MadeSection catalog={catalog} />
      <BrowseTiles catalog={catalog} />
      <Closing />
    </>
  );
}
