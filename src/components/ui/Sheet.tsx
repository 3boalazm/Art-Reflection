"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/ui/cn";

import { Icon } from "./Icon";

/**
 * A panel over the page, built on the native `<dialog>`: the browser gives
 * it the focus trap, Escape and the inert page behind it. It fills the
 * screen on phones and sits at the inline end from `md` up.
 */
export function Sheet({
  open,
  onClose,
  title,
  closeLabel,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => {
        // A click on the backdrop lands on the dialog element itself.
        if (event.target === ref.current) {
          onClose();
        }
      }}
      className={cn(
        "fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-ground p-0 text-ink shadow-overlay open:flex open:flex-col md:inset-y-0 md:start-auto md:end-0 md:w-[26rem] open:motion-sheet",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3">
        <h2 className="display-sm">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="inline-flex size-11 items-center justify-center rounded-sm text-ink transition-colors duration-(--duration-hover) hover:bg-surface-sunken"
        >
          <Icon name="close" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
      {footer ? <div className="border-t border-line px-5 py-4">{footer}</div> : null}
    </dialog>
  );
}
