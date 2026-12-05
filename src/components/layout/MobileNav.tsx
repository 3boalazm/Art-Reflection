"use client";

import { useState } from "react";

export function MobileNav({
  menuLabel,
  children,
}: {
  menuLabel: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="nav-menu"
        aria-label={menuLabel}
        className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-line-strong md:hidden"
      >
        <span className="relative h-0.5 w-[18px] bg-ink">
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
        className={`basis-full flex-col gap-4 pb-6 md:flex md:basis-auto md:flex-row md:items-center md:gap-6 md:pb-0 ${
          open ? "flex" : "hidden"
        }`}
      >
        {children}
      </div>
    </>
  );
}
