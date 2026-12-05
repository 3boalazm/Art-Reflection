import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";

import { footerGalleryWorkIds, getHomeArtwork } from "@/components/content/home-mock-data";

export async function Footer() {
  const locale = await getLocale() as "en" | "ar";
  const t = await getTranslations("footer");
  const isArabic = locale === "ar";
  const works = footerGalleryWorkIds.map(getHomeArtwork);

  return (
    <footer id="about" className="bg-dark pt-16 pb-10 text-on-dark-muted">
      <div className="mx-auto max-w-[1240px] px-6">
        <div aria-hidden="true">
          <p className="mb-6 text-sm font-bold tracking-wide text-accent uppercase">
            {t("galleryKicker")}
          </p>
          <div className="mb-12 grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-7">
            {works.map((work) => (
              <div
                key={work.id}
                className="relative aspect-[4/5] overflow-hidden rounded-md bg-surface-sunken"
              >
                <Image
                  src={`/images/art/${work.image}`}
                  alt=""
                  fill
                  sizes="(min-width: 768px) 14vw, 25vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        </div>

        <p
          className={`mb-8 text-[2.2rem] text-on-dark ${
            isArabic ? "font-arabic font-bold" : "font-display font-medium italic"
          }`}
        >
          {t("brandFull")}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-on-dark/14 pt-8 text-[0.88rem]">
          <p>{t("tagline")}</p>
          <ul className="flex gap-6">
            <li>
              <a href="#shop" className="hover:text-on-dark">
                {t("shop")}
              </a>
            </li>
            <li>
              <a href="#studio" className="hover:text-on-dark">
                {t("studio")}
              </a>
            </li>
            <li>
              <span aria-disabled="true" className="cursor-not-allowed opacity-60">
                {t("contact")}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
