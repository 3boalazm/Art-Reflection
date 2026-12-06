"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

import { FramedArtwork } from "@/components/physical/FramedArtwork";
import { StudioFurniture } from "@/components/physical/StudioFurniture";
import { Icon } from "@/components/ui/Icon";
import { WALL_LIMITS, type WallSpec } from "@/lib/walls/types";
import { cn } from "@/lib/ui/cn";

import type { PieceView } from "./studio-types";

/**
 * The wall, drawn to one scale: a millimetre is the same share of the wall's
 * width for every piece, on both axes. Pieces are placed with a transform in
 * container units of the wall, so a re-flow can ease them into place while
 * only `transform` animates.
 *
 * Physical space never mirrors (D14): the canvas is `dir="ltr"` in both
 * languages, and "left" here is the wall's left.
 */

/** A press that travels less than this is a tap, not a drag. */
const DRAG_SLOP_PX = 4;

interface Drag {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  originXMm: number;
  originYMm: number;
  mmPerPx: number;
  moved: boolean;
}

export function StudioCanvas({
  wall,
  pieces,
  selectedId,
  label,
  widthText,
  heightText,
  describedBy,
  pieceDomId,
  compact,
  onSelect,
  onOpen,
  onPlace,
  onMoveEnd,
  onNudge,
  onRemove,
}: {
  wall: WallSpec;
  /** In reading order: this is also the keyboard's tab order. */
  pieces: PieceView[];
  selectedId: string | null;
  label: string;
  widthText: string;
  heightText: string;
  /** The element that explains dragging and the keys. */
  describedBy: string;
  pieceDomId: (id: string) => string;
  /** A shorter wall, leaving room for what sits under it. */
  compact: boolean;
  onSelect: (id: string | null) => void;
  /** A tap, click, Enter or Space on a piece: the customer wants to work on it. Not sent after a drag. */
  onOpen: (id: string) => void;
  onPlace: (id: string, xMm: number, yMm: number, fine: boolean) => void;
  onMoveEnd: (id: string) => void;
  onNudge: (id: string, dxMm: number, dyMm: number) => void;
  onRemove: (id: string) => void;
}) {
  const t = useTranslations("studio");
  const wallRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  // The click that ends a drag is not a request to open the piece.
  const skipClick = useRef(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // One millimetre, in container-query units of the wall's width.
  const unit = 100 / wall.widthMm;
  const cq = (mm: number) => `${(mm * unit).toFixed(4)}cqw`;
  const ratio = (wall.widthMm / wall.heightMm).toFixed(5);

  function pointerDown(event: PointerEvent<HTMLDivElement>, piece: PieceView) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rect = wallRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // A pointer that is already gone cannot be captured; the press still selects.
    }
    skipClick.current = false;
    drag.current = {
      id: piece.id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originXMm: piece.xMm,
      originYMm: piece.yMm,
      mmPerPx: wall.widthMm / rect.width,
      moved: false,
    };
    onSelect(piece.id);
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;
    if (!active.moved) {
      if (Math.abs(dx) < DRAG_SLOP_PX && Math.abs(dy) < DRAG_SLOP_PX) return;
      active.moved = true;
      setDraggingId(active.id);
    }
    // Always from where the drag began, so snapping never accumulates.
    onPlace(active.id, active.originXMm + dx * active.mmPerPx, active.originYMm + dy * active.mmPerPx, event.altKey);
  }

  function pointerEnd(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    drag.current = null;
    setDraggingId(null);
    if (active.moved) {
      skipClick.current = true;
      onMoveEnd(active.id);
    }
  }

  function keyDown(event: KeyboardEvent<HTMLDivElement>, id: string) {
    // Alt, Ctrl and Meta with an arrow belong to the browser (history, tabs).
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = event.shiftKey ? WALL_LIMITS.nudgeLargeMm : WALL_LIMITS.snapMm;
    let dxMm = 0;
    let dyMm = 0;
    switch (event.key) {
      case "ArrowLeft":
        dxMm = -step;
        break;
      case "ArrowRight":
        dxMm = step;
        break;
      case "ArrowUp":
        dyMm = -step;
        break;
      case "ArrowDown":
        dyMm = step;
        break;
      case "Delete":
      case "Backspace":
        event.preventDefault();
        onRemove(id);
        return;
      case "Escape":
        onSelect(null);
        return;
      case "Enter":
      case " ":
        event.preventDefault();
        onOpen(id);
        return;
      default:
        return;
    }
    event.preventDefault();
    onNudge(id, dxMm, dyMm);
  }

  const frameStyle: CSSProperties = {
    // The wall never grows past the height its surroundings allow, and never past its column.
    width: `min(100%, calc(var(--studio-wall-h) * ${ratio} + 1.75rem))`,
  };
  const wallStyle: CSSProperties = {
    aspectRatio: `${wall.widthMm} / ${wall.heightMm}`,
    backgroundColor: wall.colorHex,
    containerType: "inline-size",
  };

  return (
    <div
      dir="ltr"
      className={cn(
        "mx-auto grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2 gap-y-1.5 [--studio-wall-h:32svh] sm:[--studio-wall-h:36svh]",
        compact ? "lg:[--studio-wall-h:min(38svh,26rem)]" : "lg:[--studio-wall-h:min(58svh,38rem)]",
      )}
      style={frameStyle}
    >
      <span aria-hidden="true" />
      <div aria-hidden="true" className="flex items-center gap-2 text-xs leading-4 text-ink-2 tabular-nums">
        <span className="h-px flex-1 bg-line-strong" />
        <span dir="auto">{widthText}</span>
        <span className="h-px flex-1 bg-line-strong" />
      </div>
      <div aria-hidden="true" className="flex flex-col items-center gap-2 text-xs leading-4 text-ink-2 tabular-nums">
        <span className="w-px flex-1 bg-line-strong" />
        <span dir="auto" className="rotate-180 whitespace-nowrap [writing-mode:vertical-rl]">
          {heightText}
        </span>
        <span className="w-px flex-1 bg-line-strong" />
      </div>

      <div
        ref={wallRef}
        role="group"
        aria-label={label}
        className="relative ring-1 ring-line-strong"
        style={wallStyle}
        onPointerDown={(event) => {
          // A press on bare wall lets go of the selected piece.
          if (event.target === event.currentTarget) onSelect(null);
        }}
      >
        <StudioFurniture wall={wall} className="z-[15]" />

        {pieces.map((piece) => {
          const selected = piece.id === selectedId;
          const dragging = piece.id === draggingId;
          const share = piece.outer.w / wall.widthMm;
          const pieceLabel = t("canvas.pieceLabel", { title: piece.title, config: piece.summary, size: piece.sizeText });
          const style: CSSProperties = {
            width: cq(piece.outer.w),
            transform: `translate(${cq(piece.xMm)}, ${cq(piece.yMm)})`,
          };
          return (
            <div
              key={piece.id}
              id={pieceDomId(piece.id)}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={pieceLabel}
              aria-describedby={describedBy}
              className={cn(
                "group absolute top-0 left-0 cursor-grab touch-none outline-offset-4 select-none [-webkit-touch-callout:none]",
                dragging ? "z-30 cursor-grabbing" : selected || piece.flag ? "z-20" : "z-10",
                // A re-flow eases pieces into place; a drag follows the pointer exactly.
                !dragging && "transition-transform duration-(--duration-panel) ease-out",
              )}
              style={style}
              onPointerDown={(event) => pointerDown(event, piece)}
              onPointerMove={pointerMove}
              onPointerUp={pointerEnd}
              onPointerCancel={pointerEnd}
              onClick={() => {
                if (skipClick.current) skipClick.current = false;
                else onOpen(piece.id);
              }}
              onKeyDown={(event) => keyDown(event, piece.id)}
              onDragStart={(event) => event.preventDefault()}
            >
              <div
                className={cn(
                  "relative transition-transform duration-(--duration-hover) ease-out",
                  selected ? "-translate-y-1" : "group-hover:-translate-y-0.5",
                  dragging && "scale-[1.02]",
                )}
              >
                <FramedArtwork
                  image={piece.image}
                  alt={piece.alt}
                  resolved={piece.framing.resolved}
                  frameHex={piece.framing.frameHex}
                  mountHex={piece.framing.mountHex}
                  sizes={`(min-width: 1024px) ${Math.max(4, Math.ceil(share * 45))}vw, ${Math.max(8, Math.ceil(share * 92))}vw`}
                />
                {selected ? (
                  // Two tones, so the ring shows on a white wall and on a charcoal one.
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-1 shadow-[0_0_0_2px_var(--color-surface),0_0_0_4px_var(--color-ink)]"
                  />
                ) : null}
                {piece.flag ? (
                  <>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute -inset-2.5 border-2 shadow-[0_0_0_1.5px_var(--color-surface),inset_0_0_0_1.5px_var(--color-surface)]",
                        piece.flag === "error" ? "border-solid border-error" : "border-dashed border-warning",
                      )}
                    />
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute -top-4 -right-4 inline-flex size-5 items-center justify-center rounded-full border",
                        piece.flag === "error"
                          ? "border-surface bg-error text-surface"
                          : "border-warning bg-warning-bg text-warning",
                      )}
                    >
                      <Icon name={piece.flag === "error" ? "alert" : "info"} className="size-3.5" />
                    </span>
                  </>
                ) : null}
              </div>
              {/* The press target: never smaller than 44px, however small the piece is drawn. It also keeps the image from starting a native drag. */}
              <span
                aria-hidden="true"
                className="absolute top-1/2 left-1/2 size-full min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
