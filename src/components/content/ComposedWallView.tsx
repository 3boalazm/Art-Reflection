import { getLocale } from "next-intl/server";
import type { CSSProperties } from "react";

import { FramedArtwork } from "@/components/physical/FramedArtwork";
import { WallPiece, WallScene } from "@/components/physical/WallScene";
import { Link } from "@/i18n/navigation";
import type { ComposedWall } from "@/lib/catalog/compose";
import type { AppLocale } from "@/lib/types";
import { cn } from "@/lib/ui/cn";

/**
 * A composed group of works, drawn to scale; every piece is a link to its
 * own page. With `scene`, the group is centred on a larger stretch of wall.
 */
export async function ComposedWallView({
  wall,
  scene,
  colorHex,
  viewportShare,
  priority = false,
  entrance = false,
  className,
}: {
  wall: ComposedWall;
  scene?: { widthMm: number; heightMm: number };
  colorHex?: string;
  /** How much of the viewport width the whole scene takes, for image sizing. */
  viewportShare: { base: number; lg: number };
  priority?: boolean;
  /** Part of the page's entrance: pieces hang one after another. Otherwise they ease in on scroll. */
  entrance?: boolean;
  className?: string;
}) {
  const locale = (await getLocale()) as AppLocale;
  const size = scene ?? { widthMm: wall.widthMm, heightMm: wall.heightMm };
  const dx = (size.widthMm - wall.widthMm) / 2;
  const dy = (size.heightMm - wall.heightMm) / 2;

  return (
    <WallScene wall={size} colorHex={colorHex} className={className}>
      {wall.pieces.map((piece, index) => {
        const share = piece.outer.w / size.widthMm;
        const sizes = `(min-width: 1024px) ${Math.ceil(share * viewportShare.lg)}vw, ${Math.ceil(share * viewportShare.base)}vw`;
        return (
          <WallPiece key={piece.artwork.slug} wall={size} xMm={piece.xMm + dx} yMm={piece.yMm + dy} outer={piece.outer}>
            <Link
              href={`/art/${piece.artwork.slug}`}
              className={cn(
                "block transition-transform duration-(--duration-panel) ease-out hover:-translate-y-1.5 active:translate-y-0 focus-visible:outline-offset-4",
                entrance ? "motion-hang" : "motion-reveal",
              )}
              style={{ "--i": index } as CSSProperties}
            >
              <FramedArtwork
                image={piece.artwork.image}
                alt={piece.artwork.alt[locale]}
                resolved={piece.framing.resolved}
                frameHex={piece.framing.frameHex}
                mountHex={piece.framing.mountHex}
                sizes={sizes}
                priority={priority}
              />
            </Link>
          </WallPiece>
        );
      })}
    </WallScene>
  );
}
