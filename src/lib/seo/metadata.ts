import { DEFAULT_OG_IMAGE_HEIGHT, DEFAULT_OG_IMAGE_WIDTH, SITE_NAME, defaultOgImagePath } from "./site-url";

/**
 * Per-page metadata (02 §5): its own title and description, a canonical for
 * this locale, hreflang alternates for both, and Open Graph in the page's
 * language. Paths are site-relative; the locale layout sets `metadataBase`.
 */
export function pageMetadata(input: {
  locale: string;
  /** Path after the locale, starting with `/` ("" for home). */
  path: string;
  title: string;
  description: string;
  /** False for cart, checkout, order and filtered listings. */
  index?: boolean;
  image?: { url: string; width: number; height: number; alt: string };
}) {
  const url = `/${input.locale}${input.path}`;
  const image = input.image ?? {
    url: defaultOgImagePath(input.locale),
    width: DEFAULT_OG_IMAGE_WIDTH,
    height: DEFAULT_OG_IMAGE_HEIGHT,
    alt: input.title,
  };
  return {
    title: input.title,
    description: input.description,
    robots: input.index === false ? { index: false, follow: false } : undefined,
    alternates: {
      canonical: url,
      languages: { en: `/en${input.path}`, ar: `/ar${input.path}`, "x-default": `/en${input.path}` },
    },
    openGraph: {
      type: "website" as const,
      siteName: SITE_NAME,
      title: input.title,
      description: input.description,
      url,
      locale: input.locale === "ar" ? "ar_EG" : "en_US",
      alternateLocale: input.locale === "ar" ? "en_US" : "ar_EG",
      images: [image],
    },
    twitter: { card: "summary_large_image" as const, title: input.title, description: input.description, images: [image.url] },
  };
}
