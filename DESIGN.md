# DESIGN.md — ART Reflection design system (F-05)

**Status:** confirmed from an already-built, owner-approved prototype (`.design/prototype/`), not from a fresh F-05 intake. See the decision-log row (D22) in `docs/blueprint/README.md` and `.design/brief.md` for how this came about, and the note below on how it resolved its conflict with `01-vision-and-principles.md` — read that before changing either token.

**F-05 closed out, Home-page scope.** Palette, type, space, radius, elevation and motion tokens below are all confirmed (D22) and cross-referenced in `05-ui-components.md` §2. Q11 (brand identity/logo) was raised with the owner directly rather than assumed: there is no graphic logomark yet, only the text wordmark already shipped in `nav`/`footer` — the owner chose to keep it for now and revisit a full `aboalazm-brand-os` identity pass later, so this isn't an oversight. Tokens this story's Home-page scope didn't need (`--color-tile`, `--color-editorial`, `--color-focus`, `--shadow-overlay`, layout/breakpoint/layer/icon tokens) stay proposed-only in `05-ui-components.md` until a story that needs them confirms or replaces them, same as `tile`/`editorial` below.

These are the only source of visual values. Components consume the role names below (via Tailwind's `@theme` block in `src/styles/globals.css`), never raw hex or off-scale sizes (CLAUDE.md).

## Color roles

| Token | Role | Value | Contrast |
|---|---|---|---|
| `--color-ground` | Page background | `#F4F2EE` | — |
| `--color-surface` | Raised panels, cards | `#FFFFFF` | — |
| `--color-surface-sunken` | Trays, input fills | `#ECE8E1` | — |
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

`--color-dark`, `--color-dark-surface`, `--color-on-dark`, `--color-on-dark-muted` are new roles this prototype needs that `05-ui-components.md`'s base table didn't have: a dark section *variant* (hero, rooms, footer), not a site-wide dark mode (05 §2 still correctly says dark mode itself isn't in P1). `--color-tile` and `--color-editorial` from 05's table aren't wired yet — nothing built so far needs them (they're for `FramedArtwork` renders and editorial story blocks, both later stories).

Semantic pairs (success/warning/error/info) are not yet needed by any shipped UI — add them when a story needs them, following the blueprint's existing proposed ratios (`05-ui-components.md` §2) rather than inventing new ones.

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
| Elevation | Hairlines (`--color-line`/`--color-line-strong`) separate surfaces before shadows do. Three shadow tokens, each for a specific physical thing, not a generic 1–5 scale: `--shadow-card` `0 24px 40px -28px rgba(0, 0, 0, 0.35)` (catalog/artwork cards on hover) · `--shadow-tile` `0 10px 20px -12px rgba(0, 0, 0, 0.35)` (facet tiles) · `--shadow-frame` `0 30px 60px -24px rgba(0, 0, 0, 0.6)` (framed art lifted off a dark ground, e.g. the hero). `05-ui-components.md` §2 additionally proposes a `--shadow-overlay` for drawers/sheets/popovers/dialogs — none of those exist yet, so it stays proposed, not confirmed, until one is built |
| Motion | `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)`. Durations: 100–160ms press/hover, 220–320ms panels. Transitions drop to near-zero under `prefers-reduced-motion: reduce`; entrance animations resolve immediately and the marquee is disabled |

**One orchestrated entrance per page, not fade-up on every section** (this project's own design rules, `CLAUDE.md`). The Home page's one moment is the hero headline's word-by-word reveal (pure CSS, server-rendered, no JS). A continuous, low-cost marquee is not a "reveal"; it stays for users who allow motion, has a Pause/Resume control, and is removed under `prefers-reduced-motion`. Scroll-triggered fade-ups on every section (as the raw prototype had) were deliberately dropped when porting — see the PR for this change.

## Where it's wired

- Tailwind v4 theme: `src/styles/globals.css` `@theme` block.
- Fonts: `src/app/(frontend)/[locale]/layout.tsx`.
- Components built against these tokens so far: `src/components/layout/`, `src/components/content/` (Home page, first pass).

### DS-01 deviations

- **No separate `src/styles/tokens.css`.** DS-01's bullet ("`src/styles/tokens.css` is generated from DESIGN.md") assumed a dedicated, code-generated file; by the time this story ran, the Home-page port had already wired every token directly into `src/styles/globals.css`'s Tailwind v4 `@theme` block (the only place that block can live in the import chain), and moving already-shipped, owner-approved CSS for a purely structural reason was judged not worth the risk. Instead, the drift this bullet actually guards against — DESIGN.md's documented values quietly diverging from the CSS — is caught by `src/lib/design-tokens/design-tokens.sync.test.ts`, which reads both files at test time and fails CI the moment one changes without the other. Not generated, but continuously checked.
- **Font weights exceed the story's stated minimum.** DS-01 asks for "two weights each"; the Home page already ships IBM Plex Sans and IBM Plex Sans Arabic at four weights (400/500/600/700, confirmed D22) and this story did not regress that. Fraunces (display) is untouched at its original 500/600 italic.
- **Lint covers hex colors only, not every arbitrary Tailwind value.** 05 §1 rule 1 also asks to reject arbitrary px values outside `src/styles/` and `src/components/physical/`; the Home page's already-shipped components use arbitrary Tailwind values extensively (`text-[0.68rem]`, `min-h-80`, clamp()-based sizes, etc.), so adding that broader rule now would fail the build on pre-existing, approved code far outside this story's scope. `eslint.config.mjs` therefore only rejects raw hex color literals in `.tsx` render code (scoped away from `src/components/physical/**`, where swatch/wall colors are real data); the broader arbitrary-value rule remains an open gap for whichever later story (DS-02/DS-03, once more components exist) can afford to clean up the Home page's own values against it.
- **Dev kit lives at `/{locale}/dev/kit`** (05 §1 rule 11), gated by `notFound()` outside development, with both directions shown via two independently-locale-pinned `NextIntlClientProvider` panels rather than two separate pages.
