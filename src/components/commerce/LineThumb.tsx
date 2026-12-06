import { FramedArtwork } from "@/components/physical/FramedArtwork";
import { Icon } from "@/components/ui/Icon";
import type { ArtworkImage } from "@/lib/catalog/types";
import type { ResolvedConfiguration } from "@/lib/pricing/types";
import { cn } from "@/lib/ui/cn";

/**
 * A piece on a small square of wall, in its own frame and proportions. The
 * piece fits the square whichever way it is turned; when the catalog no
 * longer has the work, the square stays so the row keeps its shape.
 */
const SIZE = {
  sm: { box: "size-16", sizes: "64px" },
  md: { box: "size-20 sm:size-24", sizes: "96px" },
} as const;

export function LineThumb({
  image,
  alt,
  resolved,
  frameHex,
  mountHex,
  size = "md",
  className,
}: {
  image: ArtworkImage | null;
  alt: string;
  resolved: Pick<ResolvedConfiguration, "outer" | "faceWidthMm" | "mountBorder"> | null;
  frameHex: string | null;
  mountHex: string | null;
  size?: keyof typeof SIZE;
  className?: string;
}) {
  const drawable = image !== null && resolved !== null;
  // Full width for a landscape piece; a portrait piece is narrowed until its height fits.
  const share = drawable ? Math.min(1, resolved.outer.w / resolved.outer.h) : 1;

  return (
    <div className={cn("flex shrink-0 items-center justify-center bg-tile p-2", SIZE[size].box, className)}>
      {drawable ? (
        <div style={{ width: `${(share * 100).toFixed(2)}%` }}>
          <FramedArtwork
            image={image}
            alt={alt}
            resolved={resolved}
            frameHex={frameHex}
            mountHex={mountHex}
            sizes={SIZE[size].sizes}
            elevation="flat"
          />
        </div>
      ) : (
        <Icon name="frame" className="size-6 text-ink-3" />
      )}
    </div>
  );
}
