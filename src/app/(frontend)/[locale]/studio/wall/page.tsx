import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { CSSProperties } from "react";

import { WallStudio } from "@/components/walls/WallStudio";
import type { StartPiece } from "@/components/walls/studio-store";
import { getCatalog } from "@/lib/catalog/queries";
import { toArtworkRef } from "@/lib/catalog/refs";
import { normalizeConfig } from "@/lib/pricing/resolve";
import type { PartialConfig } from "@/lib/pricing/types";
import { pageMetadata } from "@/lib/seo/metadata";

type SearchParams = Record<string, string | string[] | undefined>;

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
};

const single = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** `?frame=none` is an explicit "no frame"; a missing parameter falls back to the work's default. */
function readConfig(params: SearchParams): PartialConfig {
  const read = (key: string) => {
    const value = single(params[key]);
    return value === undefined ? undefined : value.toLowerCase() === "none" ? null : value;
  };
  return { size: read("size"), frame: read("frame"), mount: read("mount") };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });
  return pageMetadata({
    locale,
    path: "/studio/wall",
    title: t("titleTemplate", { title: t("studioTitle") }),
    description: t("studioDescription"),
  });
}

/**
 * The Wall Studio (04 §5). The page loads the catalog and hands the tool
 * what it needs to draw and quote in the browser; the tool sends back only
 * the design, and the cart works out sizes and prices again on the server.
 */
export default async function WallStudioPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, catalog, query] = await Promise.all([getTranslations("studio"), getCatalog(), searchParams]);

  // "See it on your wall" on a product page: start with that piece, in a configuration that can be made.
  const wanted = single(query.art);
  const artwork = wanted ? catalog.artworks.find((entry) => entry.slug === wanted) : undefined;
  const start: StartPiece | null = artwork
    ? {
        artworkSlug: artwork.slug,
        config: normalizeConfig(toArtworkRef(artwork), readConfig(query), artwork.defaultConfig, catalog.reference),
      }
    : null;

  return (
    <>
      <header className="shell pt-10 md:pt-16">
        <h1 className="display-lg motion-rise">{t("title")}</h1>
        <p className="lede motion-rise mt-3 max-w-2xl" style={{ "--i": 1 } as CSSProperties}>
          {t("lede")}
        </p>
      </header>
      <WallStudio
        artworks={catalog.artworks}
        reference={catalog.reference}
        mode={catalog.settings.mode}
        start={start}
        // The server's clock, so dated bundle rules give the same quote in the HTML and in the browser.
        now={new Date().toISOString()}
      />
    </>
  );
}
