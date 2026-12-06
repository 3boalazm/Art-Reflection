"use client";

import type { KeyboardEvent } from "react";

import { cn } from "@/lib/ui/cn";

import { isToolTab, type StudioTab } from "./studio-types";

/**
 * The Studio's tab list (WAI-ARIA tabs, automatic activation): one tab is in
 * the tab order, the arrow keys move between tabs and select as they go, Home
 * and End jump to the ends. On phones the list scrolls sideways inside itself,
 * so the page never does.
 */
export function StudioTabs({
  tabs,
  selected,
  label,
  labels,
  rtl,
  tabId,
  panelId,
  onSelect,
}: {
  tabs: readonly StudioTab[];
  selected: StudioTab;
  label: string;
  labels: Record<StudioTab, string>;
  rtl: boolean;
  tabId: (tab: StudioTab) => string;
  panelId: (tab: StudioTab) => string;
  onSelect: (tab: StudioTab) => void;
}) {
  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.indexOf(selected);
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    let next: StudioTab | undefined;
    if (event.key === forward) next = tabs[(index + 1) % tabs.length];
    else if (event.key === back) next = tabs[(index - 1 + tabs.length) % tabs.length];
    else if (event.key === "Home") next = tabs[0];
    else if (event.key === "End") next = tabs[tabs.length - 1];
    if (!next) return;
    event.preventDefault();
    onSelect(next);
    const target = document.getElementById(tabId(next));
    target?.focus();
    target?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      aria-orientation="horizontal"
      onKeyDown={keyDown}
      className="flex overflow-x-auto overscroll-x-contain border-b border-line [scrollbar-width:none]"
    >
      {tabs.map((tab) => {
        const active = tab === selected;
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            id={tabId(tab)}
            aria-selected={active}
            aria-controls={panelId(tab)}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(tab)}
            className={cn(
              "relative min-h-12 shrink-0 px-4 text-[0.9375rem] whitespace-nowrap transition-colors duration-(--duration-hover) ease-out focus-visible:-outline-offset-2 active:bg-surface-sunken lg:flex-1 lg:px-2",
              active ? "font-semibold text-ink" : "font-medium text-ink-2 hover:text-ink",
              // From `lg` up the piece and the summary are a column of their own, not tabs.
              !isToolTab(tab) && "lg:hidden",
            )}
          >
            {labels[tab]}
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-x-0 bottom-0 h-0.5 bg-ink transition-opacity duration-(--duration-hover)",
                active ? "opacity-100" : "opacity-0",
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
