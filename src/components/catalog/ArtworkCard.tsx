import { getLocale, getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";

import { FramedArtwork } from "@/components/physical/FramedArtwork";
import { describeConfig } from "@/components/product/describe-config";
import { Link } from "@/i18n/navigation";
import type { Framing } from "@/lib/catalog/framing";
import type { ListedArtwork } from "@/lib/catalog/types";
import { formatMoney } from "@/lib/format";
import type { AppLocale } from "@/lib/types";
import { cn } from "@/lib/ui/cn";

/**
 * A work as the gallery shows it: hung on a wall-toned tile in its own
 * frame, with a museum label underneath. Every tile is the same stretch of
 * wall, so a larger piece really is larger next to a smaller one.
 */
export const TILE_WALL_WIDTH_MM = 860;

export async function ArtworkCard({
  artwork,
  framing,
  heading = "h3",
  priority = false,
  index = 0,
  entrance = false,
  sizes = "(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 42vw",
  className,
}: {
  artwork: ListedArtwork;
  /** Null when the default configuration can't be made: the print is shown plainly. */
  framing: Framing | null;
  heading?: "h2" | "h3";
  priority?: boolean;
  /** Stagger position for the page entrance. */
  index?: number;
  /** Part of the page's one entrance (above the fold) rather than the scroll reveal. */
  entrance?: boolean;
  sizes?: string;
  className?: string;
}) {
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("config");
  const common = await getTranslations("common");
  const Heading = heading;
  const fromLabel =
    artwork.fromPriceMinor !== null ? common("from", { price: formatMoney(artwork.fromPriceMinor, locale) }) : null;
  const widthShare = framing ? Math.min(framing.resolved.outer.w / TILE_WALL_WIDTH_MM, 0.86) : 0.5;

  return (
    <article
      className={cn("group", entrance ? "motion-rise" : "motion-reveal", className)}
      style={{ "--i": index } as CSSProperties}
    >
      <Link href={`/art/${artwork.slug}`} className="block focus-visible:outline-offset-4">
        <div className="flex aspect-[4/5] items-center justify-center bg-tile transition-colors duration-(--duration-panel) ease-out group-hover:bg-surface-sunken">
          <div
            className="transition-transform duration-(--duration-panel) ease-out group-hover:-translate-y-1.5 group-active:translate-y-0"
            style={{ width: `${(widthShare * 100).toFixed(2)}%` }}
          >
            {framing ? (
              <FramedArtwork
                image={artwork.image}
                alt={artwork.alt[locale]}
                resolved={framing.resolved}
                frameHex={framing.frameHex}
                mountHex={framing.mountHex}
                sizes={sizes}
                priority={priority}
              />
            ) : null}
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <Heading className="display-sm underline decoration-transparent underline-offset-4 transition-[text-decoration-color] duration-(--duration-hover) group-hover:decoration-ink">
              {artwork.title[locale]}
            </Heading>
            {framing ? (
              <p className="label-text mt-1">
                {describeConfig(t, locale, {
                  size: framing.config.size,
                  frameName: framing.frameName,
                  mountName: framing.mountName,
                })}
              </p>
            ) : null}
          </div>
          {fromLabel ? (
            <p className="shrink-0 text-sm sm:pt-1 font-medium whitespace-nowrap text-ink tabular-nums">
              {fromLabel}
            </p>
          ) : null}
        </div>
      </Link>
    </article>
  );
}
