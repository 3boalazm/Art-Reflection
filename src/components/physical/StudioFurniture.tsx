import type { CSSProperties } from "react";

import { cn } from "@/lib/ui/cn";
import type { FurnitureType, WallSpec } from "@/lib/walls/types";

/**
 * What stands against the Studio's wall: a skirting board along the floor and
 * the room's furniture as a plain silhouette, both at the wall's own scale
 * and tinted from its paint colour. Decorative, and physical: it never
 * mirrors (D14) and never takes a pointer event from the pieces above it.
 */

/** Front-view outlines in a 100 × 100 box, stretched to the furniture's real width and height. */
const OUTLINES: Record<FurnitureType, string> = {
  // Back cushion between two lower arms.
  sofa: "M0 34h7V0h86v34h7v66H0Z",
  // Headboard, with the mattress a little wider below it.
  bed: "M3 0h94v56h3v44H0V56h3Z",
  // A top on two legs.
  desk: "M0 0h100v9h-4v91h-5V9H9v91H4V9H0Z",
  // A cabinet on short feet.
  sideboard: "M0 0h100v88h-6v12h-4V88H10v12H6V88H0Z",
  // A slim top on two thin legs.
  console: "M0 0h100v7h-7v93h-3V7H10v93H7V7H0Z",
};

/** Skirting boards are about 8 cm tall. */
const SKIRTING_MM = 80;

function isDark(colorHex: string): boolean {
  const value = Number.parseInt(colorHex.slice(1), 16);
  if (!Number.isFinite(value)) return false;
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  // Perceived brightness (Rec. 601), enough to pick which way to tint.
  return (r * 299 + g * 587 + b * 114) / 1000 < 110;
}

const percent = (part: number, whole: number) => `${((part / whole) * 100).toFixed(4)}%`;

export function StudioFurniture({
  wall,
  className,
}: {
  wall: Pick<WallSpec, "widthMm" | "heightMm" | "colorHex" | "furniture">;
  className?: string;
}) {
  const toward = isDark(wall.colorHex) ? "white" : "black";
  const tint = (share: number) => `color-mix(in oklab, ${wall.colorHex}, ${toward} ${share}%)`;
  const { furniture } = wall;

  const skirting: CSSProperties = {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: percent(SKIRTING_MM, wall.heightMm),
    backgroundColor: tint(6),
    borderTop: `1px solid ${tint(16)}`,
  };

  const silhouette: CSSProperties | null = furniture
    ? {
        position: "absolute",
        left: percent(furniture.centerXMm - furniture.widthMm / 2, wall.widthMm),
        bottom: 0,
        width: percent(furniture.widthMm, wall.widthMm),
        height: percent(furniture.heightMm, wall.heightMm),
        fill: tint(20),
      }
    : null;

  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <span style={skirting} />
      {furniture && silhouette ? (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={silhouette}>
          <path d={OUTLINES[furniture.type]} />
        </svg>
      ) : null}
    </div>
  );
}
