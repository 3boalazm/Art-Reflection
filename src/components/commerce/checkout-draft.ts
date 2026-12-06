import type { CheckoutValues } from "./checkout-form";

/**
 * What the customer has typed into checkout, held in this tab's memory
 * only. Switching language remounts the form; this lets it come back
 * filled in without a name, phone or address ever reaching the URL,
 * `localStorage` or `sessionStorage`. A reload or a closed tab clears it.
 */
let draft: CheckoutValues | null = null;

export function readDraft(): CheckoutValues | null {
  return draft;
}

export function writeDraft(values: CheckoutValues): void {
  // Never on the server: a module there is shared by every visitor.
  if (typeof window !== "undefined") {
    draft = values;
  }
}

export function clearDraft(): void {
  draft = null;
}
