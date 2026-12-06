"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/ui/cn";

export interface NavItem {
  href: string;
  label: string;
}

/** The primary links, marking the section the visitor is in. */
export function HeaderNav({ items, label, className }: { items: NavItem[]; label: string; className?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className={className}>
      <ul className="flex items-center gap-7">
        {items.map((item) => {
          const current = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "relative inline-flex min-h-11 items-center text-[0.9375rem] font-medium transition-colors duration-(--duration-hover) after:absolute after:inset-x-0 after:bottom-2 after:h-px after:origin-[0_50%] after:scale-x-0 after:bg-ink after:transition-transform after:duration-(--duration-panel) after:ease-out hover:text-ink hover:after:scale-x-100 rtl:after:origin-[100%_50%]",
                  current ? "text-ink after:scale-x-100" : "text-ink-2",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
