import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";

import {
  getHomeArtwork,
  heroFramedWorkIds,
  heroGalleryWorkIds,
} from "@/components/content/home-mock-data";

type WordToken = { text: string; emphasized: boolean };

function toWordTokens(start: string, emphasized: string, end: string): WordToken[] {
  return [
    ...start.split(" ").map((text) => ({ text, emphasized: false })),
    { text: emphasized, emphasized: true },
    ...end.split(" ").map((text) => ({ text, emphasized: false })),
  ];
}

export async function Hero() {
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("hero");
  const isArabic = locale === "ar";

  const words = toWordTokens(t("titleStart"), t("titleEm"), t("titleEnd"));
  const framedWorks = heroFramedWorkIds.map(getHomeArtwork);
  const galleryWorks = heroGalleryWorkIds.map(getHomeArtwork);

  return (
    <section className="relative flex min-h-[92vh] items-center overflow-hidden bg-dark text-on-dark">
      <p
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-[54%] hidden -translate-y-1/2 text-center text-[clamp(4.5rem,15vw,12rem)] leading-none whitespace-nowrap text-on-dark/6 select-none sm:block ${
          isArabic ? "font-arabic font-extrabold" : "font-display font-semibold italic"
        }`}
      >
        {t("ghost")}
      </p>

      <div className="relative z-10 mx-auto w-full max-w-[1240px] px-6 pt-24 pb-16">
        <p className="mb-6 flex items-center gap-3 text-[0.82rem] tracking-wide text-on-dark-muted uppercase">
          <span aria-hidden="true" className="inline-block h-px w-7 bg-accent" />
          {t("eyebrow")}
        </p>

        <div className="mb-10 grid items-end gap-10 md:grid-cols-[1.3fr_0.9fr]">
          <h1
            className={
              isArabic
                ? "m-0 font-arabic text-[clamp(2.4rem,6.6vw,4.6rem)] font-bold leading-[1.25]"
                : "m-0 font-display text-[clamp(3.2rem,8.4vw,7.4rem)] leading-[0.96] font-semibold italic tracking-tight text-balance"
            }
          >
            {words.map((word, index) => (
              <span key={index}>
                <span
                  className={`inline-block translate-y-2 opacity-0 [animation:var(--animate-word-in)] motion-reduce:animate-none motion-reduce:translate-y-0 motion-reduce:opacity-100 ${
                    word.emphasized ? "text-accent" : ""
                  }`}
                  style={{ animationDelay: `${index * 70}ms` }}
                >
                  {word.text}
                </span>{" "}
              </span>
            ))}
          </h1>

          <div className="pb-2">
            <p className="mb-8 max-w-[40ch] text-[1.12rem] text-on-dark-muted">{t("body")}</p>
            <div className="flex flex-wrap gap-4">
              <a
                href="#shop"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-on-dark px-6 text-[0.92rem] font-semibold text-dark transition-colors hover:bg-on-dark/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {t("cta1")}
              </a>
              <a
                href="#studio"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-on-dark/30 px-6 text-[0.92rem] font-semibold text-on-dark transition-colors hover:bg-on-dark/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {t("cta2")}
              </a>
            </div>
          </div>
        </div>

        <div aria-hidden="true" className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-4">
          {framedWorks.map((work, index) => (
            <div
              key={work.id}
              className="rounded-md bg-surface-sunken p-2.5 opacity-0 shadow-frame [animation:var(--animate-rise)] motion-reduce:animate-none motion-reduce:translate-y-0 motion-reduce:opacity-100"
              style={{ animationDelay: `${80 + index * 120}ms` }}
            >
              <div className="relative aspect-[4/5] bg-white p-2">
                <Image
                  src={`/images/art/${work.image}`}
                  alt={work.alt[locale]}
                  fill
                  sizes="(min-width: 768px) 22vw, 45vw"
                  className="object-cover"
                  priority={index === 0}
                />
              </div>
            </div>
          ))}
        </div>

        <p className="mt-16 mb-3 text-[0.8rem] font-bold tracking-wide text-on-dark uppercase">
          {t("galleryKicker")}
        </p>
        <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6">
          {galleryWorks.map((work) => (
            <div key={work.id}>
              <div className="relative mb-3 aspect-[4/5] overflow-hidden rounded-md bg-surface-sunken">
                <Image
                  src={`/images/art/${work.image}`}
                  alt={work.alt[locale]}
                  fill
                  sizes="(min-width: 768px) 16vw, 30vw"
                  className="object-cover"
                />
              </div>
              <p className="m-0 text-[0.92rem] font-bold text-on-dark">{work.title[locale]}</p>
              <p className="m-0 text-[0.8rem] text-on-dark-muted">{work.meta[locale]}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
