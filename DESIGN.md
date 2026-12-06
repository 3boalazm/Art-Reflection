# DESIGN.md — ART Reflection design system (F-05)

**Status:** confirmed from an already-built, owner-approved prototype (`.design/prototype/`), not from a fresh F-05 intake. See the decision-log row (D22) in `docs/blueprint/README.md` and `.design/brief.md` for how this came about, and the note below on how it resolved its conflict with `01-vision-and-principles.md` — read that before changing either token.

**F-05 closed out, Home-page scope.** Palette, type, space, radius, elevation and motion tokens below are all confirmed (D22) and cross-referenced in `05-ui-components.md` §2. Q11 (brand identity/logo): the owner has since supplied the logo (D31). It lives in `src/components/brand/Logo.tsx` as single-colour paths that take the text colour (`text-ink` in the header, `text-on-dark` in the footer); the Arabic interface uses the Arabic wordmark (Asset 10); the gradient tile is for app icons and the share images only (`default.jpg`, `default-ar.jpg`), so the interface keeps its one accent. Tokens this story's Home-page scope didn't need (`--color-tile`, `--color-editorial`, `--color-focus`, `--shadow-overlay`, layout/breakpoint/layer/icon tokens) stay proposed-only in `05-ui-components.md` until a story that needs them confirms or replaces them, same as `tile`/`editorial` below.

These are the only source of visual values. Components consume the role names below (via Tailwind's `@theme` block in `src/styles/globals.css`), never raw hex or off-scale sizes (CLAUDE.md).

## Color roles

| Token | Role | Value | Contrast |
|---|---|---|---|
| `--color-ground` | Page background | `#F4F2EE` | — |
| `--color-surface` | Raised panels, cards | `#FFFFFF` | — |
| `--color-surface-sunken` | Trays, input fills | `#ECE8E1` | — |
| `--color-tile` | Wall tone behind framed renders in grids, cards and the product stage | `#EFEEEA` | — |
| `--color-ink` | Primary text | `#17140F` | ≈ 16.4 : 1 on ground; ≈ 18.4 : 1 on surface |
| `--color-ink-2` | Secondary text | `#5B5650` | ≈ 6.5 : 1 on ground |
| `--color-ink-3` | Captions, meta | `#8C877F` | ≈ 3.2 : 1 on ground (large text / UI only, not small text) |
| `--color-line` | Hairlines | ink at 10% | `color-mix(in oklab, var(--color-ink) 10%, transparent)` |
| `--color-line-strong` | Control borders | ink at 22% | `color-mix(in oklab, var(--color-ink) 22%, transparent)` |
| `--color-accent` | Primary action, selection, one bold accent | `#B23324` | ≈ 5.5 : 1 on ground; ≈ 3.1 : 1 on dark (large text only) |
| `--color-accent-strong` | Hover/pressed accent | `#8E2419` | |
| `--color-on-accent` | Text/icons on accent | `#FFF3EF` | ≈ 5.7 : 1 on accent |
| `--color-dark` | Dark sections (hero, rooms, footer) | `#120F0C` | |
| `--color-dark-surface` | Raised panels on dark (marquee) | `#221D17` | |
| `--color-on-dark` | Text on dark | `#F6F1E8` | ≈ 17.0 : 1 on dark; ≈ 14.9 : 1 on dark-surface |
| `--color-on-dark-muted` | Secondary text on dark | `#B9AFA0` | ≈ 8.8 : 1 on dark; ≈ 7.7 : 1 on dark-surface |
| `--color-success` | Success text and icons | `#1E6B3A` | ≈ 5.8 : 1 on success-bg |
| `--color-success-bg` | Success banners | `#EAF4EC` | — |
| `--color-success-line` | Success banner border | `#B9D9C2` | — |
| `--color-warning` | Warning and preview-notice text | `#7A4D00` | ≈ 6.6 : 1 on warning-bg |
| `--color-warning-bg` | Warning and preview-notice banners | `#FBF3E0` | — |
| `--color-warning-line` | Warning banner border | `#EBD39A` | — |
| `--color-error` | Error text, invalid-field border | `#A3261E` | ≈ 6.3 : 1 on error-bg |
| `--color-error-bg` | Error banners | `#FBEAE8` | — |
| `--color-error-line` | Error banner border | `#EFC0BB` | — |

`--color-dark`, `--color-dark-surface`, `--color-on-dark`, `--color-on-dark-muted` are new roles this prototype needs that `05-ui-components.md`'s base table didn't have: a dark section *variant* (hero, rooms, footer), not a site-wide dark mode (05 §2 still correctly says dark mode itself isn't in P1). `--color-tile` is confirmed and wired (D25): it is the wall tone behind every `FramedArtwork` in grids, cards and the product stage. `--color-editorial` from 05's table still isn't wired — nothing built so far needs it.

Semantic pairs for success, warning and error are confirmed (D25) at the blueprint's proposed values (`05-ui-components.md` §2); forms, the cart and the preview notice use them. `info` is not wired — nothing uses it yet.

### Resolved conflict with `01-vision-and-principles.md`

`01`'s "Notes for the Direction phase" originally argued **against** a cream ground and terracotta accent ("keeps us out of the generic cream + serif + terracotta look") and proposed a near-white ground with an Egyptian-blue accent instead. The prototype this file is seeded from uses exactly the cream ground (`#F4F2EE`) and a terracotta-red accent (`#B23324`) that note warned about.

This was flagged to the owner directly rather than quietly overridden; the owner reviewed it and confirmed the prototype's cream ground and terracotta accent stand for P1. `01` has been updated in the same change to record this as superseded rather than as live guidance, so a later reader doesn't rediscover the same conflict as if it were still open. The one real tradeoff worth watching as it plays out: color fidelity of real catalog photography against a warm ground, once placeholder images are replaced (CAT-02 onward) — not a settled non-issue, just not a blocker for this page.

## Type

| Role | Family | Notes |
|---|---|---|
| `display` | Fraunces (italic, weight 500–600) | Latin only. Hero and section headlines |
| Arabic display | IBM Plex Sans Arabic, weight 700, no italic | Arabic never gets the italic serif treatment (CLAUDE.md: no italic on Arabic) |
| `ui` / body (Latin) | IBM Plex Sans | weights 400–700 |
| `ui` / body (Arabic) | IBM Plex Sans Arabic | weights 400–700, letter-spacing always 0 |

Loaded through `next/font/google` (`src/app/(frontend)/[locale]/layout.tsx`), subset per script, exposed as `--font-display`, `--font-latin`, `--font-arabic` CSS variables consumed by the `@theme` block.

## Space, radius, elevation, motion

| Group | Scale |
|---|---|
| Space | 4 · 8 · 12 · 16 · 24 · 32 · 40 · 48 · 64 · 96 · 128 px (`--space-1` … `--space-32`) |
| Radius | `--radius-sm` 4px (chips, small controls) · `--radius-md` 8px (buttons, cards, tiles) · `--radius-lg` 20px (panels, section cards) — named to match Tailwind's own `rounded-*` scale, since the `s`/`e`/`l` letters it reserves for sides collide with shorter names |
| Elevation | Hairlines (`--color-line`/`--color-line-strong`) separate surfaces before shadows do. Three shadow tokens, each for a specific physical thing, not a generic 1–5 scale: `--shadow-card` `0 24px 40px -28px rgba(0, 0, 0, 0.35)` (catalog/artwork cards on hover) · `--shadow-tile` `0 10px 20px -12px rgba(0, 0, 0, 0.35)` (facet tiles) · `--shadow-frame` `0 30px 60px -24px rgba(0, 0, 0, 0.6)` (framed art lifted off a dark ground, e.g. the hero). Two more, confirmed with the catalog (D25): `--shadow-hung` `0 1px 2px rgba(0, 0, 0, 0.14), 0 16px 24px -14px rgba(0, 0, 0, 0.42)` (a framed work hanging on a light wall: a tight contact shadow plus a soft drop) · `--shadow-overlay` `0 24px 64px -16px rgba(0, 0, 0, 0.28)` (filter sheet, dialogs, the added-to-cart panel) |
| Motion | `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)` for everything that enters or responds · `--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1)` for things that move between two resting places (a dragged frame settling, a panel sliding). Durations: `--duration-press` 120ms · `--duration-hover` 180ms · `--duration-panel` 280ms · `--duration-enter` 700ms. Under `prefers-reduced-motion: reduce` every animation and transition resolves immediately |

### Motion language (D25)

The first Home page allowed one hero entrance and nothing else. The owner's brief for the gallery build asked for the movement the prototype had, as one system rather than scattered effects, so this replaces that rule. The art stays the subject; motion only shows where a work is and what a control did.

| Verb | Class | What moves | Where |
|---|---|---|---|
| Hang | `motion-hang` | A framed work settles onto the wall: 14px down, 0.985 → 1, opacity. Staggered by `--i` | The one orchestrated entrance of a page: the Home wall, the product stage |
| Rise | `motion-rise` | Text and controls arrive after the art: 14px up, opacity. Staggered by `--i` | Page headers, beside a hang |
| Reveal | `motion-reveal` | Content below the fold eases in as it scrolls into view: 28px up, opacity | Sections and grid rows. A CSS scroll-driven animation behind `@supports (animation-timeline: view())`; without support the content is simply there |
| Drift | `motion-drift` | A hung work counter-scrolls by ±`--drift` | Editorial pairs only, never text |
| Tick | `motion-tick` | A value that just changed (price, size) | The configurator, cart totals |
| Sheet | `motion-sheet` | 12px up, opacity | Filter sheet, added-to-cart panel, dialogs |

Rules:
- Only `transform` and `opacity` animate. Colors and borders may transition on hover and focus. Never `transition: all`.
- One orchestrated entrance (a hang with its rises) per page. Reveal is ambient and must never hide content from a browser without scroll timelines, a reader without JavaScript, or a search engine.
- No scroll hijacking, no parallax on text, no cursor followers, no looping decoration. Hover effects sit inside `@media (hover: hover)`.
- Art never zooms, tilts or filters on hover (05 §1 rule 8): a hovered card lifts its frame by a few pixels and deepens the wall shadow, nothing else.
- Buttons press to 0.97. Exits are faster than entrances.
- No animation library: the language is CSS. The only JavaScript-driven movement is dragging a frame in the Wall Studio, which sets a `transform` from pointer events.

## Where it's wired

- Tailwind v4 theme: `src/styles/globals.css` `@theme` block.
- Fonts: `src/app/(frontend)/[locale]/layout.tsx`.
- Type roles: `display-xl`, `display-lg`, `display-md`, `display-sm`, `lede`, `label-text` utilities in `src/styles/globals.css`. Each swaps family, weight, tracking and leading under `:lang(ar)`, so components never branch on the locale for type.
- Components built against these tokens: `src/components/ui/` (primitives), `src/components/physical/` (framed renders, walls), `src/components/layout/`, `src/components/catalog/`, `src/components/product/`, `src/components/commerce/`, `src/components/walls/`, `src/components/content/`.

### DS-01 deviations

- **No separate `src/styles/tokens.css`.** DS-01's bullet ("`src/styles/tokens.css` is generated from DESIGN.md") assumed a dedicated, code-generated file; by the time this story ran, the Home-page port had already wired every token directly into `src/styles/globals.css`'s Tailwind v4 `@theme` block (the only place that block can live in the import chain), and moving already-shipped, owner-approved CSS for a purely structural reason was judged not worth the risk. Instead, the drift this bullet actually guards against — DESIGN.md's documented values quietly diverging from the CSS — is caught by `src/lib/design-tokens/design-tokens.sync.test.ts`, which reads both files at test time and fails CI the moment one changes without the other. Not generated, but continuously checked.
- **Font weights exceed the story's stated minimum.** DS-01 asks for "two weights each"; the Home page already ships IBM Plex Sans and IBM Plex Sans Arabic at four weights (400/500/600/700, confirmed D22) and this story did not regress that. Fraunces (display) is untouched at its original 500/600 italic.
- **Lint covers hex colors only, not every arbitrary Tailwind value.** 05 §1 rule 1 also asks to reject arbitrary px values outside `src/styles/` and `src/components/physical/`; the Home page's already-shipped components use arbitrary Tailwind values extensively (`text-[0.68rem]`, `min-h-80`, clamp()-based sizes, etc.), so adding that broader rule now would fail the build on pre-existing, approved code far outside this story's scope. `eslint.config.mjs` therefore only rejects raw hex color literals in `.tsx` render code (scoped away from `src/components/physical/**`, where swatch/wall colors are real data); the broader arbitrary-value rule remains an open gap for whichever later story (DS-02/DS-03, once more components exist) can afford to clean up the Home page's own values against it.
- **Dev kit lives at `/{locale}/dev/kit`** (05 §1 rule 11), gated by `notFound()` outside development, with both directions shown via two independently-locale-pinned `NextIntlClientProvider` panels rather than two separate pages.
