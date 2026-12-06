"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/ui/Button";

/** Opens the browser's print dialog for the page it is on. */
export function PrintButton({ children }: { children: ReactNode }) {
  return (
    <Button variant="secondary" onClick={() => window.print()}>
      {children}
    </Button>
  );
}
