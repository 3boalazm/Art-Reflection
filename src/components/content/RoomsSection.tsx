import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";

import { getHomeArtwork, roomTileGradients, roomTiles } from "@/components/content/home-mock-data";

export async function RoomsSection() {
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("rooms");
  const isArabic = locale === "ar";

  const tileLabels = { a: t("tileA"), b: t("tileB") };

  return (
    <section id="rooms" className="scroll-mt-16 bg-dark py-24 text-on-dark md:scroll-mt-16">
      <div className="mx-auto max-w-[1240px] px-6">
        <div className="mb-12 max-w-[60ch]">
          <p className="mb-3 text-[0.8rem] font-bold tracking-wide text-on-dark uppercase">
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

        <p className="mb-6 text-sm text-on-dark-muted">{t("inspirationNote")}</p>
        <div className="grid gap-6 md:grid-cols-[1.3fr_1fr]">
          {roomTiles.map((tile) => {
            const work = getHomeArtwork(tile.workId);
            return (
              <div
                key={tile.id}
                className={`relative flex min-h-80 items-end overflow-hidden rounded-lg p-8 ${
                  tile.id === "a" ? "md:min-h-[420px]" : ""
                }`}
                style={{ background: roomTileGradients[tile.id] }}
              >
                <Image
                  src={`/images/art/${work.image}`}
                  alt={work.alt[locale]}
                  fill
                  sizes="(min-width: 768px) 55vw, 100vw"
                  className="object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-[linear-gradient(0deg,rgba(10,8,6,0.68)_0%,rgba(10,8,6,0.08)_45%,rgba(10,8,6,0.3)_100%)]"
                />
                <span
                  className={`relative z-10 text-[1.5rem] text-on-dark ${
                    isArabic ? "font-arabic font-bold" : "font-display font-medium italic"
                  }`}
                >
                  {tileLabels[tile.id]}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
