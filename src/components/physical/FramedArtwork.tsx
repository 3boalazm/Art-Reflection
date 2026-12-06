import Image from "next/image";
import type { CSSProperties } from "react";

import type { ArtworkImage } from "@/lib/catalog/types";
import type { ResolvedConfiguration } from "@/lib/pricing/types";
import { cn } from "@/lib/ui/cn";

/**
 * One artwork drawn the way it is made: print, optional mount, optional
 * frame, each at its real proportion. Every length comes from
 * `resolveConfiguration()`; this component only turns millimetres into
 * shares of its own width (container-query units), so the same piece is
 * correct at any size and next to any other piece.
 *
 * A physical render never mirrors (D14): it is always `dir="ltr"`.
 */
export interface FramedArtworkProps {
  image: ArtworkImage;
  alt: string;
  resolved: Pick<ResolvedConfiguration, "outer" | "faceWidthMm" | "mountBorder">;
  /** Null: unframed. */
  frameHex: string | null;
  /** Null: no mount. */
  mountHex: string | null;
  /** The rendered width of the piece, for `next/image`. */
  sizes: string;
  priority?: boolean;
  /** `hung` casts the wall shadow; `flat` is for a piece inside a small diagram. */
  elevation?: "hung" | "flat";
  className?: string;
}

export function FramedArtwork({
  image,
  alt,
  resolved,
  frameHex,
  mountHex,
  sizes,
  priority = false,
  elevation = "hung",
  className,
}: FramedArtworkProps) {
  const { outer, faceWidthMm, mountBorder } = resolved;
  const cq = (mm: number) => `${((mm / outer.w) * 100).toFixed(3)}cqw`;
  const framed = faceWidthMm > 0 && frameHex !== null;
  const mounted = framed && mountBorder !== null && mountHex !== null;

  const frameStyle: CSSProperties = framed
    ? {
        borderStyle: "solid",
        borderWidth: cq(faceWidthMm),
        // Four faces of one moulding, lit from above: the mitres come from the border itself.
        borderTopColor: `color-mix(in oklab, ${frameHex}, white 12%)`,
        borderInlineStartColor: frameHex,
        borderInlineEndColor: `color-mix(in oklab, ${frameHex}, black 7%)`,
        borderBottomColor: `color-mix(in oklab, ${frameHex}, black 16%)`,
      }
    : {};

  const mountStyle: CSSProperties = mounted
    ? { backgroundColor: mountHex, padding: `${cq(mountBorder.y)} ${cq(mountBorder.x)}` }
    : {};

  return (
    <div
      dir="ltr"
      className={cn("relative w-full", className)}
      style={{ aspectRatio: `${outer.w} / ${outer.h}`, containerType: "inline-size" }}
    >
      <div
        className={cn("absolute inset-0 box-border", elevation === "hung" && "shadow-hung")}
        style={frameStyle}
      >
        <div className="relative h-full w-full" style={mountStyle}>
          <div className="relative h-full w-full overflow-hidden" style={{ backgroundColor: image.swatchHex }}>
            <Image src={image.src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
            {mounted ? (
              // The bevel where the mount is cut: a hairline of shadow around the window.
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{ boxShadow: "inset 0 0 0 0.35cqw rgba(0, 0, 0, 0.1), inset 0 0.6cqw 1.2cqw rgba(0, 0, 0, 0.12)" }}
              />
            ) : null}
          </div>
        </div>
        {framed ? (
          // The frame's lip casts a little shade onto whatever it holds.
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ boxShadow: "inset 0 0.5cqw 1.4cqw rgba(0, 0, 0, 0.22), inset 0 0 0 0.25cqw rgba(0, 0, 0, 0.16)" }}
          />
        ) : null}
      </div>
    </div>
  );
}
