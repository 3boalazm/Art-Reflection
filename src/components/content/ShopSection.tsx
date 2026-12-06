import { getLocale, getTranslations } from "next-intl/server";

import { ArtworkCard } from "@/components/content/ArtworkCard";
import { InspirationTile } from "@/components/content/InspirationTile";
import { homeArtworks, inspirationTiles } from "@/components/content/home-mock-data";

export async function ShopSection() {
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("shop");
  const isArabic = locale === "ar";

  const facetText: Record<(typeof inspirationTiles)[number]["slug"], { label: string; alt: string }> = {
    calm: { label: t("facetCalm"), alt: t("facetCalmAlt") },
    warm: { label: t("facetWarm"), alt: t("facetWarmAlt") },
    bold: { label: t("facetBold"), alt: t("facetBoldAlt") },
    minimal: { label: t("facetMinimal"), alt: t("facetMinimalAlt") },
    "living-room": { label: t("facetLiving"), alt: t("facetLivingAlt") },
    bedroom: { label: t("facetBedroom"), alt: t("facetBedroomAlt") },
  };

  return (
    <section id="shop" className="scroll-mt-16 py-24 md:scroll-mt-16">
      <div className="mx-auto max-w-[1240px] px-6">
        <p role="note" className="mb-8 rounded-md border border-line-strong bg-surface px-4 py-3 text-sm font-semibold text-ink-2">
          {t("previewNotice")}
        </p>
        <div className="mb-12 max-w-[60ch]">
          <p className="mb-3 text-[0.8rem] font-bold tracking-wide text-accent uppercase">
            {t("kicker")}
          </p>
          <h2
            className={`m-0 text-[clamp(2rem,4vw,3.2rem)] leading-[1.08] tracking-tight ${
              isArabic ? "font-arabic font-bold leading-[1.3] tracking-normal" : "font-display font-semibold"
            }`}
          >
            {t("title")}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {homeArtworks.map((work) => (
            <ArtworkCard
              key={work.id}
              work={work}
              locale={locale}
              sampleLabel={t("sampleTag")}
            />
          ))}
        </div>
        <p className="mt-3 text-[0.82rem] text-ink-2">{t("note")}</p>

        <p className="mt-16 mb-4 text-sm text-ink-2">{t("inspirationNotice")}</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
          {inspirationTiles.map((tile) => (
            <InspirationTile
              key={tile.slug}
              image={tile.image}
              label={facetText[tile.slug].label}
              alt={facetText[tile.slug].alt}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
