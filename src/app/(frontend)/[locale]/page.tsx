import { getTranslations, setRequestLocale } from "next-intl/server";

import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Hero } from "@/components/content/Hero";
import { Marquee } from "@/components/content/Marquee";
import { RoomsSection } from "@/components/content/RoomsSection";
import { ShopSection } from "@/components/content/ShopSection";
import { Statement } from "@/components/content/Statement";
import { StudioSection } from "@/components/content/StudioSection";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("common");

  return (
    <>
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
