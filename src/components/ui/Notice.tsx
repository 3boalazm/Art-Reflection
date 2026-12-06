import type { ReactNode } from "react";

import { cn } from "@/lib/ui/cn";

import { Icon, type IconName } from "./Icon";

/** An inline message. Colour is never the only signal: each tone has its own icon and wording. */
export type NoticeTone = "info" | "success" | "warning" | "error";

const TONE: Record<NoticeTone, { box: string; icon: IconName }> = {
  info: { box: "border-line-strong bg-surface text-ink", icon: "info" },
  success: { box: "border-success-line bg-success-bg text-success", icon: "check" },
  warning: { box: "border-warning-line bg-warning-bg text-warning", icon: "alert" },
  error: { box: "border-error-line bg-error-bg text-error", icon: "alert" },
};

export function Notice({
  tone = "info",
  title,
  children,
  className,
  live = false,
}: {
  tone?: NoticeTone;
  title?: string;
  children?: ReactNode;
  className?: string;
  /** Announce when it appears (for messages that follow an action). */
  live?: boolean;
}) {
  const style = TONE[tone];
  return (
    <div
      role={live ? (tone === "error" ? "alert" : "status") : "note"}
      className={cn("flex gap-3 rounded-sm border px-4 py-3 text-sm leading-relaxed", style.box, className)}
    >
      <Icon name={style.icon} className="mt-0.5" />
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title && "mt-0.5", "text-ink-2")}>{children}</div> : null}
      </div>
    </div>
  );
}
