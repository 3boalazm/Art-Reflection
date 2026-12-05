import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";

import { getHomeArtwork, roomTiles } from "@/components/content/home-mock-data";

export async function RoomsSection() {
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("rooms");
  const isArabic = locale === "ar";

  const tileLabels = { a: t("tileA"), b: t("tileB") };
  const tileGradient = {
    a: "radial-gradient(130% 130% at 15% 0%, #3A332A 0%, #1B1711 70%)",
    b: "radial-gradient(130% 130% at 85% 0%, #7A2B22 0%, #231512 70%)",
  };

  return (
    <section id="rooms" className="bg-dark py-24 text-on-dark">
      <div className="mx-auto max-w-[1240px] px-6">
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

        <div className="grid gap-6 md:grid-cols-[1.3fr_1fr]">
          {roomTiles.map((tile) => {
            const work = getHomeArtwork(tile.workId);
            return (
              <div
                key={tile.id}
                className={`relative flex min-h-80 items-end overflow-hidden rounded-lg p-8 transition-transform duration-200 ease-out hover:-translate-y-1 ${
                  tile.id === "a" ? "md:min-h-[420px]" : ""
                }`}
                style={{ background: tileGradient[tile.id] }}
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
