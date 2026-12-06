import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { seedArtworks } from "@/lib/catalog/seed-catalog";
import { seedReferenceData } from "@/lib/pricing/seed-reference";
import { WallDesignSchema } from "@/lib/walls/types";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

import { searchKey } from "./ArtPanel";
import { WallStudio } from "./WallStudio";
import type { StartPiece } from "./studio-store";

// The real `Link` needs Next's router, which a unit test does not mount.
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const NOW = "2026-01-01T00:00:00.000Z";
const STORAGE_KEY = "ar:wall-studio:v1";
const first = seedArtworks[0];
const firstTitle = first?.title.en ?? "";

function renderStudio(options: { locale?: "en" | "ar"; start?: StartPiece | null } = {}) {
  const locale = options.locale ?? "en";
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === "ar" ? ar : en} timeZone="Africa/Cairo">
      <WallStudio artworks={seedArtworks} reference={seedReferenceData} mode="preview" start={options.start ?? null} now={NOW} />
    </NextIntlClientProvider>,
  );
}

/** The pieces hung on the wall: the canvas's own buttons. */
function hung(): HTMLElement[] {
  return within(screen.getByRole("group", { name: /^Your wall/ })).queryAllByRole("button");
}

function addFirstWork(times = 1) {
  for (let i = 0; i < times; i++) {
    const button = screen.getAllByRole("button", { name: `Add ${firstTitle} to the wall` })[0];
    if (!button) throw new Error("No add button");
    fireEvent.click(button);
  }
}

/** jsdom applies no CSS, so both the phone bar's button and the desktop column's are "visible": either will do. */
function pressAddToCart() {
  const button = screen.getAllByRole("button", { name: "Add wall to cart" })[0];
  if (!button) throw new Error("No add-to-cart button");
  fireEvent.click(button);
}

function savedDesign(): unknown {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  return raw ? (JSON.parse(raw) as { design: unknown }).design : null;
}

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/en/studio/wall");
  // jsdom does not scroll.
  Element.prototype.scrollIntoView = () => undefined;
  // jsdom has no matchMedia: the Studio then lays out as on a phone (five tabs).
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("WallStudio", () => {
  it("opens on the living-room wall with a first step and three works to start from", () => {
    renderStudio();
    expect(screen.getByRole("group", { name: "Your wall, 400 × 280 cm, with no pieces yet" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Start with one work" })).toBeTruthy();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Wall", "Art", "Arrange", "Piece", "Summary"]);
    expect(screen.getByRole("tab", { name: "Wall" }).getAttribute("aria-selected")).toBe("true");
    expect(hung()).toHaveLength(0);
  });

  it("renders in Arabic without Arabic-Indic digits and with an unmirrored canvas", () => {
    const { container } = renderStudio({ locale: "ar" });
    expect(screen.getByRole("heading", { name: "ابدأ بعمل واحد" })).toBeTruthy();
    expect(/[٠-٩]/.test(container.textContent ?? "")).toBe(false);
    expect(screen.getByRole("group", { name: /^جدارك/ }).parentElement?.getAttribute("dir")).toBe("ltr");
  });

  it("hangs a work, selects it and prices it", () => {
    renderStudio();
    addFirstWork();
    const pieces = hung();
    expect(pieces).toHaveLength(1);
    expect(pieces[0]?.getAttribute("aria-label")).toContain(firstTitle);
    expect(pieces[0]?.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(`${firstTitle} added to the wall.`)).toBeTruthy();
    // The seed's default: A3, oak frame, white mount at EGP 1,900 (standard tier).
    expect(screen.getAllByText("EGP 1,900").length).toBeGreaterThan(0);
    expect(screen.queryByRole("heading", { name: "Start with one work" })).toBeNull();
  });

  it("applies the wall discount from three framed pieces and nudges toward the next tier", () => {
    renderStudio();
    addFirstWork(2);
    expect(screen.getByText("Add 1 more framed piece for 5% off the wall")).toBeTruthy();
    addFirstWork();
    expect(screen.getByText("Wall discount (5%)")).toBeTruthy();
    expect(screen.getByText("Add 2 more framed pieces for 8% off the wall")).toBeTruthy();
    expect(screen.getByText("Preview prices. The final price is confirmed with your order request.")).toBeTruthy();
  });

  it("moves a piece with the arrow keys, announces where it is and switches to hand arrangement", () => {
    renderStudio();
    addFirstWork();
    const piece = hung()[0];
    if (!piece) throw new Error("No piece");
    fireEvent.keyDown(piece, { key: "ArrowRight" });
    expect(screen.getByText(/is now .* cm from the left edge and .* cm above the floor\.$/)).toBeTruthy();
    expect(screen.getByText("Arranged by hand")).toBeTruthy();

    // Shift moves 5 cm: from the grid position after the first nudge.
    const before = screen.getByText(/is now/).textContent ?? "";
    fireEvent.keyDown(piece, { key: "ArrowRight", shiftKey: true });
    const after = screen.getByText(/is now/).textContent ?? "";
    const left = (text: string) => Number(/is now ([\d.]+) cm/.exec(text)?.[1]);
    expect(left(after) - left(before)).toBe(5);
  });

  it("removes the selected piece with Delete and deselects with Escape", () => {
    renderStudio();
    addFirstWork(2);
    const [one] = hung();
    if (!one) throw new Error("No piece");
    fireEvent.keyDown(one, { key: "Escape" });
    expect(hung().every((piece) => piece.getAttribute("aria-pressed") === "false")).toBe(true);
    fireEvent.keyDown(one, { key: "Delete" });
    expect(hung()).toHaveLength(1);
    expect(screen.getByText(`${firstTitle} removed from the wall.`)).toBeTruthy();
  });

  it("offers only configurations that exist and changes the piece's size", () => {
    renderStudio();
    addFirstWork();
    fireEvent.click(screen.getByRole("tab", { name: "Piece" }));
    const panel = screen.getByRole("tabpanel", { name: "Piece" });
    expect(within(panel).getAllByRole("radio", { name: /^A[234]/ })).toHaveLength(3);
    expect(within(panel).getByRole("radio", { name: "No frame" })).toBeTruthy();
    const price = () => within(panel).getAllByText(/^EGP [\d,]+$/)[0]?.textContent;
    const before = price();
    fireEvent.click(within(panel).getByRole("radio", { name: /^A2/ }));
    // The first work is landscape. A2 in its default frame and mount finishes at 88.1 × 63.4 cm,
    // shown as the piece's finished size and again beside the chosen size.
    expect(within(panel).getAllByText("88.1 × 63.4 cm").length).toBeGreaterThan(0);
    // The price follows the pricing engine; here it only has to follow the change.
    expect(price()).toMatch(/^EGP [\d,]+$/);
    expect(price()).not.toBe(before);
    // Without a frame there is no mount to choose.
    fireEvent.click(within(panel).getByRole("radio", { name: "No frame" }));
    expect(within(panel).getByText("A mount needs a frame.")).toBeTruthy();
    expect(within(panel).queryByRole("radio", { name: "No mount" })).toBeNull();
  });

  it("explains itself instead of adding an empty wall, and sends nothing", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderStudio();
    pressAddToCart();
    expect(screen.getByText("Add at least one piece before adding the wall to your cart.")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Summary" }).getAttribute("aria-selected")).toBe("true");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a wall with overlapping frames and points at the checks", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderStudio();
    addFirstWork(2);
    const [one, two] = hung();
    if (!one || !two) throw new Error("No pieces");
    // Walk the first piece onto the second: 5 cm at a time.
    for (let i = 0; i < 6; i++) fireEvent.keyDown(one, { key: "ArrowRight", shiftKey: true });
    pressAddToCart();
    expect(screen.getByText("Fix the problems below before adding this wall to your cart.")).toBeTruthy();
    expect(screen.getByText("Two frames overlap. Move one to continue.")).toBeTruthy();
    expect(screen.getByText("Must fix")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the design without any price and confirms with a link to the cart", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ version: 1, count: 1 }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    renderStudio();
    addFirstWork();
    pressAddToCart();
    await waitFor(() => expect(screen.getByText("Wall added to your cart")).toBeTruthy());

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/cart/walls");
    const body = JSON.parse(String(init.body)) as { name: string; design: unknown };
    expect(body.name).toBe("Living room wall");
    expect(WallDesignSchema.safeParse(body.design).success).toBe(true);
    expect(String(init.body)).not.toMatch(/price|minor|total/i);
    expect(screen.getByRole("link", { name: "View cart" }).getAttribute("href")).toBe("/cart");
    // The design is kept.
    expect(hung()).toHaveLength(1);
  });

  it("shows the issues a refused wall comes back with", async () => {
    const problem = { status: 422, code: "WALL_INVALID", issues: [{ code: "UNAVAILABLE", severity: "error", itemIds: ["p1"] }] };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(problem), { status: 422 })));
    renderStudio();
    addFirstWork();
    pressAddToCart();
    await waitFor(() => expect(screen.getByText("This wall can't be added yet")).toBeTruthy());
    expect(screen.getByText("This piece is no longer available. Replace or remove it.")).toBeTruthy();
  });

  it("asks for a name before adding", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderStudio();
    addFirstWork();
    fireEvent.change(screen.getByLabelText("Name this wall"), { target: { value: "   " } });
    pressAddToCart();
    expect(screen.getByText("Give the wall a name.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("saves the design in this browser and restores it on the next visit", () => {
    const view = renderStudio();
    addFirstWork(2);
    view.unmount();
    expect(WallDesignSchema.safeParse(savedDesign()).success).toBe(true);

    renderStudio();
    expect(hung()).toHaveLength(2);
  });

  it("adds a product page's piece to the restored design and takes it out of the address", () => {
    const view = renderStudio();
    addFirstWork();
    view.unmount();

    window.history.replaceState(null, "", "/en/studio/wall?art=x&size=A4");
    const second = seedArtworks[1];
    if (!second) throw new Error("Seed needs two works");
    renderStudio({ start: { artworkSlug: second.slug, config: { size: "A4", frame: null, mount: null } } });
    expect(hung()).toHaveLength(2);
    expect(window.location.search).toBe("");
    expect((savedDesign() as { items: unknown[] }).items).toHaveLength(2);
  });

  it("starts over only after confirming", () => {
    renderStudio();
    addFirstWork();
    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(hung()).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, clear the wall" }));
    expect(hung()).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "Start with one work" })).toBeTruthy();
  });

  it("changes the wall from the size fields and clamps what is out of range", () => {
    renderStudio();
    const width = screen.getByLabelText("Width (cm)") as HTMLInputElement;
    fireEvent.change(width, { target: { value: "350" } });
    expect(screen.getByRole("group", { name: /^Your wall, 350 × 280 cm/ })).toBeTruthy();
    fireEvent.change(width, { target: { value: "5" } });
    // Out of range while typing: nothing changes until the field is left.
    expect(screen.getByRole("group", { name: /^Your wall, 350 × 280 cm/ })).toBeTruthy();
    fireEvent.blur(width);
    expect(screen.getByRole("group", { name: /^Your wall, 100 × 280 cm/ })).toBeTruthy();
    expect(width.value).toBe("100");
  });

  it("filters the works by title and offers a way back from no matches", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("tab", { name: "Art" }));
    const panel = screen.getByRole("tabpanel", { name: "Art" });
    const search = within(panel).getByLabelText("Find a work");
    fireEvent.change(search, { target: { value: firstTitle.toUpperCase() } });
    expect(within(panel).getAllByRole("listitem")).toHaveLength(1);
    fireEvent.change(search, { target: { value: "zzzz" } });
    expect(within(panel).getByText("No work has that title")).toBeTruthy();
    fireEvent.click(within(panel).getByRole("button", { name: "Clear the search" }));
    expect(within(panel).getAllByRole("listitem")).toHaveLength(seedArtworks.length);
  });

  it("moves between tabs with the arrow keys, reversed in Arabic", () => {
    const view = renderStudio();
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Art" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "End" });
    expect(screen.getByRole("tab", { name: "Summary" }).getAttribute("aria-selected")).toBe("true");
    view.unmount();

    renderStudio({ locale: "ar" });
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "الأعمال" }).getAttribute("aria-selected")).toBe("true");
  });
});

describe("searchKey", () => {
  it("ignores case, accents, Arabic vowel marks and common spelling variants", () => {
    expect(searchKey("  Café  ")).toBe("cafe");
    expect(searchKey("أُفُق")).toBe(searchKey("افق"));
    expect(searchKey("مدينة")).toBe(searchKey("مدينه"));
    expect(searchKey("على")).toBe(searchKey("علي"));
  });
});
