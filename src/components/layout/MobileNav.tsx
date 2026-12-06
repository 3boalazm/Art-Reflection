"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";

export function MobileNav({
  menuLabel,
  children,
}: {
  menuLabel: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  function handleMenuClick(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element) || !event.target.closest("a")) return;

    setOpen(false);
    // The selected link is hidden when the disclosure closes. Keep focus on
    // the persistent trigger so keyboard users never fall back to <body>.
    triggerRef.current?.focus();
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="nav-menu"
        aria-label={menuLabel}
        className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:hidden"
      >
        <span aria-hidden="true" className="relative h-0.5 w-[18px] bg-ink">
          <span
            className={`absolute inset-x-0 h-0.5 bg-ink transition-transform duration-200 ease-out ${
              open ? "top-0 rotate-45" : "-top-1.5 rotate-0"
            }`}
          />
          <span
            className={`absolute inset-x-0 h-0.5 bg-ink transition-transform duration-200 ease-out ${
              open ? "top-0 -rotate-45" : "top-1.5 rotate-0"
            }`}
          />
        </span>
      </button>
      <div
        id="nav-menu"
        onClick={handleMenuClick}
        className={`basis-full flex-col gap-4 pb-6 md:flex md:basis-auto md:flex-row md:items-center md:gap-6 md:pb-0 ${
          open ? "flex" : "hidden"
        }`}
      >
        {children}
      </div>
    </>
  );
}
