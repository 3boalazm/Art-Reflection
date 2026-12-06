"use client";

import { useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/ui/cn";

import type { NavItem } from "./HeaderNav";
import { LanguageSwitch } from "./LanguageSwitch";

/** The primary navigation on small screens: a full-height sheet with large targets. */
export function MobileMenu({
  items,
  labels,
}: {
  items: NavItem[];
  labels: { menu: string; close: string; primary: string };
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <>
      <button
        type="button"
        aria-label={labels.menu}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="inline-flex size-11 items-center justify-center rounded-sm text-ink transition-colors duration-(--duration-hover) hover:bg-surface-sunken lg:hidden"
      >
        <Icon name="menu" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={labels.menu} closeLabel={labels.close}>
        <nav aria-label={labels.primary}>
          <ul>
            {items.map((item, index) => {
              const current = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href} className="motion-rise border-b border-line" style={{ "--i": index } as React.CSSProperties}>
                  <Link
                    href={item.href}
                    aria-current={current ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={cn("display-md flex min-h-16 items-center justify-between gap-4 py-3", current && "text-accent")}
                  >
                    {item.label}
                    <Icon name="arrow" directional className="text-ink-3" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-6">
          <LanguageSwitch />
        </div>
      </Sheet>
    </>
  );
}
