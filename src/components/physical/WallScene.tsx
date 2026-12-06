import type { CSSProperties, ReactNode } from "react";

import type { Rect } from "@/lib/types";
import { cn } from "@/lib/ui/cn";

/**
 * A wall at a consistent scale: one millimetre is the same share of the
 * scene for every piece on it. Positions and sizes arrive in millimetres
 * (from the layout engine) and become percentages of the wall here.
 * Always `dir="ltr"`: a wall does not mirror in Arabic (D14).
 */
export interface WallSize {
  widthMm: number;
  heightMm: number;
}

const percent = (part: number, whole: number) => `${((part / whole) * 100).toFixed(4)}%`;

/** Where a piece sits on a wall, as CSS percentages of the wall. */
export function wallPlacement(wall: WallSize, piece: { xMm: number; yMm: number; outer: Rect }): CSSProperties {
  return {
    position: "absolute",
    left: percent(piece.xMm, wall.widthMm),
    top: percent(piece.yMm, wall.heightMm),
    width: percent(piece.outer.w, wall.widthMm),
  };
}

export function WallScene({
  wall,
  colorHex,
  children,
  className,
  label,
}: {
  wall: WallSize;
  /** The wall's paint colour (content data). Omit to let the page ground show through. */
  colorHex?: string;
  children: ReactNode;
  className?: string;
  /** Read by assistive technology in place of the picture. */
  label?: string;
}) {
  return (
    <div
      dir="ltr"
      role={label ? "img" : undefined}
      aria-label={label}
      className={cn("relative w-full", className)}
      style={{ aspectRatio: `${wall.widthMm} / ${wall.heightMm}`, backgroundColor: colorHex }}
    >
      {children}
    </div>
  );
}

export function WallPiece({
  wall,
  xMm,
  yMm,
  outer,
  children,
  className,
  style,
}: {
  wall: WallSize;
  xMm: number;
  yMm: number;
  outer: Rect;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={className} style={{ ...wallPlacement(wall, { xMm, yMm, outer }), ...style }}>
      {children}
    </div>
  );
}
