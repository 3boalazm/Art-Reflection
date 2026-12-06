"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";

/** The filters on small screens: the same links, inside a sheet that stays open while you choose. */
export function FilterSheet({
  children,
  labels,
}: {
  children: ReactNode;
  labels: { open: string; title: string; close: string; done: string };
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} aria-haspopup="dialog" className="lg:hidden">
        <Icon name="filter" />
        {labels.open}
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={labels.title}
        closeLabel={labels.close}
        footer={
          <Button block onClick={() => setOpen(false)}>
            {labels.done}
          </Button>
        }
      >
        {children}
      </Sheet>
    </>
  );
}
