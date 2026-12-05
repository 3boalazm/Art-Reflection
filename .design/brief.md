# Design brief — ART Reflection

**How this brief came to be.** Not a fresh F-05 intake. The owner had an HTML/CSS prototype already built (`.design/prototype/index.html`, `product.html`) and asked directly for the Home page to be built from it, skipping the formal direction phase. This brief records what we took from that prototype as the confirmed direction, so later stories (DS-01 onward) build on one system instead of guessing.

## Business line

Persuade surface (01 §home sketch): curated wall art, framed prints and gallery walls, made to order for Egyptian homes. The hero's job is to make the product — art, scaled, on a real wall — the whole argument.

## What we took from the prototype

- **Palette:** warm cream ground (`#F4F2EE`), near-black ink, one terracotta-red accent (`#B23324`), a near-black dark mode for the hero/rooms/footer sections. See `DESIGN.md` for the full ramp and contrast check.
- **Type:** Fraunces (italic, display) paired with IBM Plex Sans / IBM Plex Sans Arabic for UI and body — a warm editorial serif against a precise, calm sans. Arabic headings drop the italic for weight 700 Plex Arabic (CLAUDE.md: no italic on Arabic).
- **Layout:** an asymmetric hero grid (headline left-weighted, intro copy right), overlapping framed-art tiles rising out of a dark hero, a horizontal marquee of artist/material facts, a three-step "how it works," a plain catalog grid, mood/room facet tiles, and a two-tile room split.
- **The one bold thing:** the hero's framed-art row sitting over a near-black ground with a huge ghost wordmark behind it — art, at scale, is the whole opening statement.

## What we left out or changed

- **Motion:** the prototype animates every section in on scroll (`.reveal` fade-up everywhere), adds a cursor-follow badge and magnetic-button mouse tracking, and count-up numbers. This project's own design rules (CLAUDE.md, `aboalazm-uiux-os`) call for exactly one orchestrated entrance per page and flag per-section scroll-reveal as the generic pattern to avoid. We kept the hero's word-by-word reveal (pure CSS, already that one moment) and the marquee (cheap, continuous, already RTL/reduced-motion aware); we dropped the cursor badge, magnetic buttons and count-up — decorative client JS with no real payoff against the performance budget.
- **Placeholder content:** the prototype's own catalog cards are explicitly fake ("Placeholder" tag, note under the grid) — kept clearly marked as mock data in `src/components/content/home-mock-data.ts`, pending CAT-01…CAT-06.

## Conflict flagged and resolved

`01-vision-and-principles.md`'s "Notes for the Direction phase" argued for a near-white ground and an Egyptian-blue accent specifically to avoid "the generic cream + serif + terracotta look" — the prototype is exactly that look. This was put to the owner directly rather than proceeding quietly; the owner reviewed it and confirmed the prototype's cream ground and terracotta accent for P1. `01` and the README decision log (D22) are updated in the same change to reflect this as a resolved, deliberate choice rather than an open question.

## Tried / rejected

- A JS-driven scroll-reveal wrapper for every section — rejected for matching the project's own "AI-slop" motion warning almost exactly.
- Re-encoding the prototype's `.webp` art as part of this change — not needed; the files already serve well through `next/image`.
