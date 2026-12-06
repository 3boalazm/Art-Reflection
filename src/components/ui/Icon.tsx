import type { ReactNode } from "react";

import { cn } from "@/lib/ui/cn";

/**
 * One line-icon set: 24px grid, 1.5 stroke, current text colour. Icons are
 * decorative here; the control that holds one carries the label.
 * Directional icons take `directional` and mirror in RTL; objects never do.
 */
const PATHS = {
  bag: <path d="M5 8h14l-1 12H6L5 8Zm4 0V6a3 3 0 0 1 6 0v2" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  search: <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4-4" />,
  filter: <path d="M4 7h16M7 12h10M10 17h4" />,
  trash: <path d="M5 7h14M10 7V5h4v2m-7 0 1 12h8l1-12" />,
  ruler: <path d="M3 9h18v6H3V9Zm4 0v3m4-3v2m4-2v3m4-3v2" />,
  frame: <path d="M4 4h16v16H4V4Zm4 4h8v8H8V8Z" />,
  info: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v6m0-9v.5" />,
  alert: <path d="M12 4 2.5 20h19L12 4Zm0 6v5m0 2.5v.5" />,
  center: <path d="M12 3v18M5 8h14v8H5V8Z" />,
  layout: <path d="M4 5h7v14H4V5Zm9 0h7v6h-7V5Zm0 8h7v6h-7v-6Z" />,
  undo: <path d="M9 7 4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  className,
  directional = false,
}: {
  name: IconName;
  className?: string;
  directional?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-5 shrink-0", directional && "rtl:-scale-x-100", className)}
    >
      {PATHS[name]}
    </svg>
  );
}
