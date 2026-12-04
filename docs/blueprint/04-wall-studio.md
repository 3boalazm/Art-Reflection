# 04 · Wall Studio

> Choose artworks. Arrange them. Preview your wall. Buy everything together.

The Wall Studio is ART Reflection's signature experience. It turns a one-frame purchase into a whole-wall decision and answers the two questions that stop people from buying art online: *will it fit?* and *will it look right?* Everything it renders is a real, buyable configuration at real scale.

## 1. Scope by phase

| Phase | What ships | Notes |
|---|---|---|
| **P1 — foundation** | Layout engine (generators, anchoring, validation) · `WallRenderer` (read-only) · curated gallery walls · hanging map page (Should) | Built for gallery walls; the Studio reuses all of it (D02) |
| **P2 — Studio v1** | Interactive editor: wall setup, templates, add / replace / remove, drag with snapping, per-piece options, apply to all, price dock, add the whole wall to cart, autosave, save, share | Behind the `studio` feature flag until launch |
| **P2.1** | My wall photo with calibration · furniture library · curator mode · AI-recommended tray | |
| **P3** | Lighting match on photos · AR placement of a whole wall · stylist consultations | |

## 2. Concepts

| Term | Definition |
|---|---|
| Wall | The surface: width and height in mm, color, optional furniture, optional photo, eye level |
| Piece | One configured artwork at a position: artwork + size + frame + mount + x, y |
| Outer rect | A piece's footprint: its final framed size, from `resolveConfiguration()` ([06](06-data-model.md)) |
| Group | All pieces; its bounding box is the arrangement |
| Gap | Target spacing between neighbouring outer rects (default 60 mm) |
| Template | A rule that positions pieces: `row`, `grid`, `column`, `salon`, `preset` — or `free` (manual) |
| Eye level | Height of the arrangement's center above the floor when no furniture is set (default 1450 mm) |
| Clearance | Space between the top of the furniture and the arrangement's bottom (default 200 mm) |
| Hanging point | Where a nail goes for a piece, from its frame's hanger specification |

## 3. Geometry

- **Units:** integer millimetres everywhere (D04).
- **Origin:** top-left of the wall; x grows to the right, y grows down; the floor is at `y = wall.heightMm`.
- **Positions** are the top-left corner of each piece's outer rect.
- **Physical space never mirrors** (D14). In Arabic the interface mirrors, but the wall, positions, rulers and arrow keys stay physical: ← always moves left.
- **Frame math lives in one place:** the Studio never computes outer sizes itself; it asks `resolveConfiguration()`.
- **Rendering:** `scale = min((viewportW − 2·pad) / wall.widthMm, (viewportH − 2·pad) / wall.heightMm)` pixels per mm; zoom multiplies it (0.5×–4×). Pieces are DOM elements (`FramedArtwork`, [05](05-ui-components.md)) placed with `transform: translate(...)`.

## 4. Screens

### Desktop

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ ← Back   Living room wall            ↶ Undo  ↷ Redo         Save   Share   ? │
├─────────┬──────────────────────────────────────────────────┬─────────────────┤
│ Wall    │                                                  │ Inspector       │
│ Layout  │          ┌──────┐   ┌──────┐   ┌──────┐          │ selected piece  │
│ Art     │          │      │   │      │   │      │          │ or the wall     │
│ Frames  │          │      │   │      │   │      │          │                 │
│         │          └──────┘   └──────┘   └──────┘          │ Size  A4 A3 A2  │
│         │      ▁▁▁▁▁▁▁▁▁▁▁ sofa 220 cm ▁▁▁▁▁▁▁▁▁▁▁         │ Frame ● ● ● ● ○ │
│         │   wall 380 × 270 cm · arrangement 150 × 63.4 cm  │ Mount ○ ● ●     │
├─────────┴──────────────────────────────────────────────────┴─────────────────┤
│ 3 pieces · Subtotal EGP 5,700 · Wall discount 5% −EGP 285 · Total EGP 5,415   │
│                                                [ Add the whole wall to cart ] │
└──────────────────────────────────────────────────────────────────────────────┘
```
*The numbers use the seed prices (06 › Seeds): three A3 prints with oak frames and white mounts, 60 mm apart.* In Arabic, the panels, inspector and dock mirror; the canvas does not.

### Mobile

```
┌──────────────────────────────┐
│ ←  My wall        ↶  ↷  Share │
├──────────────────────────────┤
│                              │
│      ┌─┐   ┌──┐   ┌─┐        │
│      └─┘   │  │   └─┘        │
│            └──┘              │
│    ▁▁▁▁▁▁▁ sofa ▁▁▁▁▁▁▁        │
│                              │
├──────────────────────────────┤
│ 3 pieces · EGP 5,415  [Add wall] │
├──────────────────────────────┤
│  Wall   Layout   Art   Frames │
└──────────────────────────────┘
```
Selecting a piece opens a bottom sheet: thumbnail and title · Size chips · Frame swatches · Mount · nudge pad · Replace · Remove.

## 5. The flow

The vision's four steps form a guided first run. After step 1, every panel is available in any order.

### Step 1 — Wall

Three ways to start: **room preset**, **custom size**, **my wall photo** (P2.1).

| Preset | Wall (W × H) | Default furniture | Furniture (W × H) |
|---|---|---|---|
| Living room | 400 × 280 cm | Sofa | 220 × 85 cm |
| Bedroom | 360 × 270 cm | Bed headboard | 180 × 110 cm |
| Home office | 300 × 270 cm | Desk | 140 × 75 cm |
| Dining room | 360 × 270 cm | Sideboard | 180 × 80 cm |
| Hallway | 250 × 270 cm | None (console optional) | 100 × 80 cm |

- Custom size: width 100–800 cm, height 200–400 cm, in 1 cm steps.
- Wall colors: six presets (white, warm white, greige, sage, clay, charcoal) plus a custom picker. These are content colors, not brand tokens ([05](05-ui-components.md)).
- Furniture: type and width are editable; it renders as a flat silhouette on the floor, centered by default and draggable sideways.

### Step 2 — Layout

Templates live in the `layout-templates` collection so curators can rename them, change defaults and add presets without code; the generators live in `src/lib/layout`.

| Code | Name (EN · AR) | Pieces | Generator | Default pieces | Best for |
|---|---|---|---|---|---|
| `solo` | The Statement · القطعة الواحدة | 1 | row | A2 portrait, mounted | Above a sofa, bed or console |
| `duo` | The Pair · الثنائي | 2 | row | 2 × A3 portrait | Above a bed or sideboard |
| `trio` | The Trio · الثلاثي | 3 | row | 3 × A3 portrait, mounted | Above a sofa of 180 cm or more |
| `center-line` | Center Line · على خط واحد | 3–6 | row (centers aligned, mixed sizes) | A2 + 2 × A3 + 2 × A4 | Long walls, mixed sizes |
| `grid-2x2` | The Grid 2×2 · الشبكة 2×2 | 4 | grid | 4 × A3 portrait | Dining room, office |
| `grid-2x3` | The Grid 2×3 · الشبكة 2×3 | 6 | grid | 6 × A4 portrait | Office, hallway |
| `grid-3x3` | The Grid 3×3 · الشبكة 3×3 | 9 | grid | 9 × A4 portrait | Statement wall |
| `ladder` | The Column · العمودي | 2–3 | column | 2 × A3 landscape | Narrow walls, beside doors, stairs |
| `eclectic-5` | The Eclectic · التكوين الحر | 5 | preset | A2 portrait, 2 × A3 landscape, 2 × A4 portrait | Living rooms, creative spaces |
| `salon-7` | The Salon · حائط المعرض | 7 | salon | A2, 2 × A3, 4 × A4, mixed orientations | Large statement walls |

Arabic names are drafts for the copywriter.

### Step 3 — Art

- **Art tray** tabs: Recommended · Search · Saved · Collections. Filter chips: orientation, available size, mood. Tiles show the artwork framed in the wall's most-used frame.
- **Add:** drag onto the wall (desktop) — it fills the nearest empty slot, or lands at the drop point in free mode. Tap **+** (mobile) — it fills the next empty slot or lands at the wall's center.
- **Replace:** select a piece → *Replace* → the tray filters to the same orientation and sizes; the piece keeps its slot.
- **Per piece:** size (only sizes this artwork offers) · frame (four swatches + *No frame*) · mount (none, white, cream; disabled without a frame) · final size · price · Remove · Duplicate (Could).
- **Apply to all:** frame and mount.

### Step 4 — Review and buy

- **Price dock:** number of pieces, subtotal, wall discount with its tier, total; "Delivery fee is calculated at checkout".
- **Validation summary** (§8) — errors block *Add the whole wall to cart* and say how to fix them.
- **Save · Share · Hanging map** (preview).

## 6. Layout engine — `src/lib/layout` (P1)

Pure TypeScript without framework imports, fully unit-tested. Used by gallery walls (P1), the Studio (P2), the quiz's set composer (P2) and the hanging map.

```ts
type Mm = number; // integer millimetres

interface WallSpec {
  widthMm: Mm;
  heightMm: Mm;
  eyeLevelMm: Mm;   // default 1450
  clearanceMm: Mm;  // default 200
  furniture?: { type: FurnitureType; widthMm: Mm; heightMm: Mm; centerXMm: Mm };
}

interface LayoutPiece { id: string; outerWMm: Mm; outerHMm: Mm } // in slot order

interface LayoutRequest {
  template: LayoutTemplate; // generator, params, and slots for presets
  wall: WallSpec;
  pieces: LayoutPiece[];
  gapMm: Mm;                // default 60
}

interface LayoutResult {
  positions: { id: string; xMm: Mm; yMm: Mm }[];
  bounds: { xMm: Mm; yMm: Mm; wMm: Mm; hMm: Mm };
  issues: LayoutIssue[];    // §8
}

declare function generateLayout(req: LayoutRequest): LayoutResult;
declare function anchorGroup(bounds: Rect, wall: WallSpec): { dxMm: Mm; dyMm: Mm };
declare function validateDesign(design: WallDesign, resolved: ResolvedPiece[]): LayoutIssue[];
declare function suggestFit(req: LayoutRequest): LayoutRequest | null;
declare function minWallWidth(bounds: Rect): Mm; // bounds.wMm + 2 × 200 (see Anchoring)
```

Pipeline: generator positions pieces around a local origin → `anchorGroup` moves the group onto the wall → `validateDesign` reports issues → positions round to whole millimetres.

### Generators

- **`row`** — params `{ align: 'center' | 'top' | 'bottom' }`. Pieces run left to right in slot order, separated by the gap, aligned on their centers (default), tops or bottoms.
- **`grid`** — params `{ rows, cols }`. Cell = largest outer width × largest outer height; each piece is centered in its cell; cells are separated by the gap in both directions; filled row by row.
- **`column`** — a vertical stack on a shared center axis, separated by the gap.
- **`salon`** — params `{ targetAspect }` (default 1.5). Deterministic greedy packing:
  1. Sort pieces by area (largest first; ties by slot order). Place the first at the origin.
  2. For each next piece, list candidate positions: for every placed rect and each of its four sides, at the gap's distance, aligned to that side's start, center and end.
  3. Drop candidates that come closer than the gap to any placed rect.
  4. Score = bounding-box area growth + 0.3 × distance from the group center + 0.5 × |bounding-box aspect − targetAspect| (normalized).
  5. Take the lowest score; ties go to the earliest candidate. The same input always gives the same layout.
- **`preset`** — fixed slots `{ slot, size, orientation, xMm, yMm }` authored at the template's default gap. Each piece keeps its slot's center; a piece larger than its slot is reported as an overlap rather than pushing neighbours. The spacing control is disabled ("This layout has fixed spacing. Switch to free to adjust it.").

### Anchoring

- **Horizontal:** the group's center sits on the furniture's center, or on the wall's center without furniture.
- **Vertical:** with furniture, the group's bottom sits `clearance` above the furniture; without furniture, the group's center sits at eye level (`y = wall.heightMm − eyeLevelMm`).
- Keep the group 50 mm inside the wall edges when possible; if it can't fit, keep it centered and report `GROUP_LARGER_THAN_WALL`.
- **Minimum wall width:** `minWallWidth()` is the group's width plus 200 mm on each side, the free wall a group needs to look right. Gallery wall pages state it: the 150 cm trio "Needs a wall at least 190 cm wide" (05 › §5.6).

### Sizing guidance

- With furniture, a group about two-thirds of the furniture's width usually looks right. Between 55% and 80%: "Your arrangement is 150 cm wide — about two-thirds of your 220 cm sofa." Outside that range, suggest a larger or smaller layout.
- `suggestFit()` powers *Make it fit*: it tries the same template with each piece one size smaller, then with fewer pieces, until the group fits.

## 7. Interaction (P2)

### Selecting and editing

- Tap or click selects a piece (outline in the accent color); clicking the empty wall deselects. Shift-click adds to the selection for align and distribute (Could).
- **Sizes are discrete products.** Size changes happen in the inspector, never by dragging handles. In template mode the layout re-flows; in free mode the piece keeps its center.
- Any manual drag in template mode switches the design to `free`, with a toast: "Switched to free arrangement. Undo to go back."

### Dragging

- Pointer events on the piece; `touch-action: none` on the canvas.
- During a drag the piece moves with a CSS transform only (no React state per frame); the position is committed on pointer up as one history step.
- **Snapping:** to a 10 mm grid (toggle in settings; hold Alt/Option to bypass during a drag).
- **Smart guides** (within 6 screen px): wall center, furniture center, eye-level line, and other pieces' start, center and end (x) and top, center and bottom (y). 1 px accent lines, visible only while dragging.
- **Equal spacing:** when a gap matches another gap in the group (±2 mm), both show their value ("6 cm").

### Keyboard (focus in the canvas)

| Key | Action |
|---|---|
| Tab · Shift+Tab | Next · previous piece |
| Arrow keys | Move 10 mm (Shift: 50 mm · Alt: 1 mm), physical direction in both languages |
| Enter | Open the inspector for the selection |
| Delete · Backspace | Remove the selected piece (undoable) |
| Ctrl/⌘+Z · Ctrl/⌘+Shift+Z | Undo · redo |
| Ctrl/⌘+D | Duplicate the selected piece (Could) |
| Esc | Deselect, or close the open sheet |
| + · − · 0 | Zoom in · zoom out · fit |

Shortcuts bind to `event.code` (the physical key), not `event.key`, so Ctrl/⌘+Z and Ctrl/⌘+D stay on the same keys when the keyboard is set to Arabic.

### Touch

- Tap selects; dragging a selected piece moves it; dragging the empty canvas pans when zoomed; pinch zooms the canvas; double-tap fits.
- The piece sheet has a nudge pad: 1 cm per tap, repeating on long press.

### History

Undo and redo up to 100 steps. Each committed action is one step: drag end, option change, add, remove, template applied, wall changed.

## 8. Validation

| Code | Rule | Severity | Message (EN) | Message (AR) | Blocks cart |
|---|---|---|---|---|---|
| `OVERLAP` | Two outer rects intersect | Error | Two frames overlap. Move one to continue. | إطاران متداخلان. حرّك أحدهما للمتابعة. | Yes |
| `OUT_OF_WALL` | A piece extends past the wall | Error | A frame is outside the wall. Move it back inside. | أحد الإطارات خارج حدود الحائط. أعِده إلى داخله. | Yes |
| `GROUP_LARGER_THAN_WALL` | The arrangement is bigger than the wall | Error | This layout is larger than your wall. Try smaller sizes. | هذا التوزيع أكبر من حائطك. جرّب مقاسات أصغر. | Yes |
| `UNAVAILABLE` | Artwork unpublished or configuration unavailable | Error | This piece is no longer available. Replace or remove it. | هذه القطعة لم تعد متاحة. استبدلها أو احذفها. | Yes |
| `TIGHT_GAP` | A gap between neighbours under 20 mm | Warning | Frames closer than 2 cm can look crowded. | المسافة الأقل من 2 سم قد تبدو مزدحمة. | No |
| `BEHIND_FURNITURE` | A piece's bottom is below the furniture top, within its span | Warning | This frame sits behind the {furniture}. | هذا الإطار يقع خلف {furniture}. | No |
| `HEIGHT_HINT` | Without furniture, the group's center is more than 400 mm from eye level | Hint | Walls usually look best with the center about 145 cm from the floor. | يبدو الحائط غالبًا أفضل عندما يكون منتصف التكوين على ارتفاع 145 سم تقريبًا من الأرض. | No |
| `MAX_PIECES` | 20 pieces already on the wall | Prevented | A wall can hold up to 20 pieces. | يمكن أن يضم الحائط حتى 20 قطعة. | — |

`{furniture}` uses localized nouns: sofa · الكنبة, bed · السرير, desk · المكتب, sideboard · البوفيه, console · الكونسول. All messages go through the copywriter.

## 9. Pricing

- The dock prices pieces on the client with `src/lib/pricing` and the price table, so it updates instantly. The server recomputes at add-to-cart and at checkout (D16).
  - `GET /api/pricing/table` answers `Cache-Control: public, max-age=0, s-maxage=300, stale-while-revalidate=60` with an `ETag`. Its body carries `pricingVersion` (a hash of what it contains) and `validUntil` (the next rule start or end).
  - The client treats the table as fresh for 60 seconds, refetches it on focus and before add-to-cart when older, and drops it at `validUntil`.
  - Add-to-cart answers with the server's quote and `pricingVersion`. The drawer shows the server's numbers; when the version differs, the client refetches the table and says "Prices were updated."
- **Wall discount:** the best active `WallBundleRule` whose `minFramedPieces` is met by the group's framed pieces, applied to the group's subtotal ([06 › Cart pricing](06-data-model.md)). Unframed prints count toward the subtotal but not toward the tier.
- Example with the seed prices (06 › Seeds): an A2 with a black frame, two A3 and two A4 with black frames and mounts → "5 pieces · Subtotal EGP 7,700 · Wall discount 8% −EGP 616 · Total EGP 7,084".
- A nudge appears only when it is true and close: "Add 2 more framed pieces for 10% off."
- A curated gallery wall may use a fixed set discount instead (`GalleryWall.discountMode = fixed`).

## 10. Add the whole wall to cart

`POST /api/cart/walls` with an `Idempotency-Key` header and `{ source: 'gallery_wall' | 'studio', galleryWallId?, wallDesignId?, design: WallDesign }`

1. The server parses `design` with `WallDesignSchema` (strict, at most 20 items) and migrates an older `schemaVersion` first.
2. It resolves and validates every piece. Layout errors answer `422 WALL_INVALID` with the issue codes; an unavailable piece answers `409 PIECE_UNAVAILABLE`.
3. The fixed set discount applies only when `galleryWallId` is published and the design holds exactly its set's artworks; otherwise the tiered rules apply. `source` never decides a discount.
4. It freezes the design into a `WallGroup`, adds one line per piece (quantity 1) and answers `201` with the whole cart. The drawer opens on the group.
5. The same key and body return the stored response, so a retry never adds a second group. The button is disabled while the request is pending.

`PUT /api/cart/groups/{groupId}` replaces a group (*Edit wall*, P2) and `DELETE /api/cart/groups/{groupId}` removes one; both return the cart. *Undo* after a removal posts the snapshot again.

In the cart, a wall group shows a mini render, its pieces and the wall discount. Removing a single piece (not the whole group) keeps the group and recalculates the discount. Buying the same wall twice means adding it twice (two groups). Orders copy wall groups for production and the hanging map.

## 11. Save, share, ownership (P2)

- **Autosave:** the draft goes to `localStorage` under `ar.studio.draft.v1:{publicId | new}` (a copy opened from the cart uses `…:cart:{groupId}`), debounced by 1 s. On return it is parsed with `WallDesignSchema`, migrated by `schemaVersion` and offered back ("Continue your wall?"); an invalid draft is dropped.
- **Save:** signed in → saved to the account (`/account/walls`). Guest → saved under a guest token (httpOnly cookie, 180 days), with an offer to "Email me this wall" (magic link creates or links an account). Every save sends `baseVersion` as an `If-Match` header; the server accepts only when it still matches the stored `version` (06 §9) and returns the next version, which replaces the client's `baseVersion`. A mismatch answers `409 DESIGN_CHANGED` (§21).
- **Share:** creates an unlisted, read-only copy at `/w/{shortId}` (8 characters, no look-alike characters) with preview images from `/api/og/wall/{shortId}` (1200 × 630 and 1080 × 1350). Targets: WhatsApp, copy link, the phone's share sheet.
- **Shared view:** wall render, pieces with prices, *Customize this wall* (copies it into the viewer's Studio), *Add the whole wall to cart*.
- **Privacy:** a wall photo is never part of a shared copy unless the owner turns on "Include my photo" (off by default).

## 12. Hanging map (P1 Should for gallery walls · P2 for Studio designs)

- An HTML page with a print stylesheet at `/{locale}/hanging-map/{token}`; customers print it or save it as PDF from the browser, and operations prints the same page for the box. The browser shapes Arabic text correctly, which JavaScript PDF libraries often don't.
- **Contents:** the arrangement drawn to scale on A4 landscape with numbered pieces · reference point **R** = top-left corner of the arrangement · a table per piece: number, artwork, size, final size, nail position from R (right and down, in cm to the nearest 0.5) and hanger type · the height of R above the floor when the wall height is known · tools and steps · a tip to tape paper templates first.
- **Nail positions** use `production-settings.hangers` by frame size:
  - `sawtooth` → one nail at `(x + w/2, y + dropMm)`.
  - `d-rings` → two nails at `(x + insetMm, y + dropMm)` and `(x + w − insetMm, y + dropMm)`.
- **Token:** random and unguessable, scoped to one order's wall group or one saved design.

## 13. My wall photo (P2.1)

**Before upload, the guidance:** stand square to the wall at chest height · hold the phone in landscape · include the whole area · use even light · tape an A4 sheet flat to the wall (recommended).

**Calibration**

1. **A4 sheet (recommended):** drag four handles onto the sheet's corners. A homography maps the photo to the wall plane (210 × 297 mm), giving scale and perspective.
2. **Known length:** drag a line along something measured (wall width, door width) and type its length. Gives scale only; assumes a straight-on photo.
3. **Floor line (optional):** enables eye-level and furniture rules.

**Rendering:** pieces are laid out on the rectified wall plane and projected back onto the photo with a CSS `matrix3d` per piece; shadows follow the projection.

**Storage and privacy:** downscaled to a 2048 px long edge and stripped of EXIF data (including location) in the browser before upload; stored in the private bucket; deleted after 30 days unless saved; never public (§11).

**Honesty:** the UI says "Calibrated previews are close, not exact. Measure your wall before ordering."

## 14. Curator mode (P2.1)

Staff open a gallery wall in the Studio with extra controls: save to the `GalleryWall`, set default configurations, discount mode and reference wall, and save an arrangement as a new preset template.

## 15. AI hooks (P2)

- The *Recommended* tray calls `recommendForWall(design, profile?)` ([08 › AI services](08-tech-architecture.md)). Candidates are published, available artworks, scored by mood and room fit, palette harmony with the wall color and the pieces already placed, and the orientations the empty slots need.
- *Fill empty slots* (Could) fills a template in one action; the customer then edits.

## 16. Accessibility

- Every piece is focusable, with a label such as "Morning Light, A3, oak frame, white mount, 46 by 63.4 centimetres, 120 centimetres from the left, 80 from the top".
- A polite live region announces moves and validation results; guides are visual only.
- **List view:** a table of pieces with numeric x and y inputs and the same options. The Studio is fully usable without dragging.
- **Furniture** has no drag-only control: an offset field (cm from wall center) sits beside the silhouette, and Left/Right arrow keys nudge it by 1 cm (10 cm with Shift) when focused.
- **Zoom and pan** have visible buttons (+, −, fit) beside the keyboard shortcuts (§7); when zoomed, arrow keys pan the canvas when no piece is selected.
- **Calibration handles** (§13) are focusable in document order and move 1 screen px per arrow-key press (10 px with Shift), the same pattern as piece dragging.
- Numeric fields (custom wall size, list-view x/y, calibration's known length) accept Arabic-Indic and Persian digits and normalize them like `TrackForm` (05 §5).
- Selection outlines and guides keep ≥ 3:1 contrast on every wall color (the outline switches color on dark walls).
- Reduced motion: no animated re-flow; pieces move to their new positions instantly.
- Touch targets ≥ 44 px; the inspector works by keyboard alone.

## 17. RTL

- Panels, sheets, toolbar and price dock mirror. The canvas, rulers, positions and arrow-key directions do not (D14).
- Positions always say "from the left" in both languages ("120 سم من اليسار"); the reference point R is the top-left corner in both languages.

## 18. State and persistence

```ts
interface StudioState {
  design: WallDesign;                          // the only stored fact (06 › Wall design, schemaVersion 1)
  baseVersion: number | null;                   // wall-designs.version this edit started from
  selection: string[];                         // piece ids
  history: { past: Patch[]; future: Patch[] }; // immer patches of `design` only, max 100
  ui: {
    panel: 'wall' | 'layout' | 'art' | 'frames' | null;
    zoom: number;
    panXMm: number;
    panYMm: number;
    snapping: boolean;
    view: 'canvas' | 'list';
  };
}
```

`pricing` and `issues` (§8, §9) are never stored: they're derived from `design` through `useWallQuote(design)` and `useValidation(design)`, memoized hooks that call `validateDesign()` and the pricing table, so they can never go stale against a `design` the store already changed.

- `createStudioStore()` returns a fresh store per Studio mount (a factory, not a module-level singleton), so two instances — the editor and a shared-view preview, or two tabs — never share state.
- One selector per piece so a drag doesn't re-render the whole wall.
- Saved designs carry `schemaVersion`; migrations upgrade old designs on load.

## 19. Performance budgets

- Studio route JavaScript ≤ 300 KB gzip, lazy-loaded. A saved wall renders in ≤ 2.5 s on a mid-range Android phone over 4G.
- Dragging stays at 60 fps with 20 pieces on a mid-range Android phone.
- Canvas images are sized to rendered pixels × device pixel ratio (max 800 px long edge).
- The tray pages 24 items at a time; images lazy-load.

## 20. Analytics

| Event | When | Properties |
|---|---|---|
| `studio_opened` | Studio loads | `entry`: home · nav · product · gallery_wall · quiz · shared |
| `wall_set` | Step 1 completed or wall changed | `preset`, `widthCm`, `heightCm`, `furniture`, `photo` |
| `template_applied` | Template chosen | `code`, `pieces` |
| `piece_added` | Piece added | `artworkId`, `source`: recommended · search · saved · collection |
| `piece_replaced` · `piece_removed` | — | `artworkId` |
| `piece_configured` | Option changed | `field`: size · frame · mount, `value` |
| `apply_to_all` | — | `field`, `value` |
| `validation_blocked` | Add to cart blocked | `codes` |
| `design_saved` | Save | `auth`: guest · account |
| `design_shared` | Share | `channel`: whatsapp · copy · native |
| `wall_added_to_cart` | Success | `pieces`, `subtotal`, `wallDiscount` |
| `hanging_map_opened` | — | `context`: order · design |
| `studio_left` | Page hidden or unloaded | `state`: empty · partial · priced |

## 21. Edge cases

- An artwork is unpublished after a design was saved → the piece shows `UNAVAILABLE` with suggestions.
- Prices changed since saving → the dock shows current prices; saved designs never lock prices.
- Materials for a configuration run out → the piece shows *Made to order — +N days*; the delivery estimate uses the longest lead time.
- The wall is smaller than the template → `GROUP_LARGER_THAN_WALL` with *Make it fit*.
- A very wide wall with a small layout → the sizing hint suggests larger sizes or more pieces.
- The same design is open in two tabs → saves send the version they started from (`If-Match`, §11). A newer saved version answers `409 DESIGN_CHANGED`, and the tab shows "This wall changed elsewhere. Reload?" with *Reload* and *Keep mine* (which saves over it). Tabs on the same draft hear each other through the `storage` event.
- A shared link opened after the owner deleted the design → a friendly page with similar gallery walls.

## 22. Acceptance checklist — Studio v1 (P2)

- [ ] Start from a room preset, a gallery wall or blank; custom wall sizes within limits.
- [ ] Every template applies and re-flows when sizes or spacing change; a manual drag switches to free mode (undoable).
- [ ] Add, replace and remove pieces from Recommended, Search, Saved and Collections.
- [ ] Drag with grid snapping and smart guides; keyboard moves; list view gives the same control.
- [ ] Size, frame and mount per piece; apply to all; final size and price shown for the selection.
- [ ] Every rule in §8 is enforced; a blocked add-to-cart explains the fix.
- [ ] The dock total equals the server quote at add-to-cart; wall discount tiers apply.
- [ ] *Add the whole wall to cart* creates one wall group; editing from the cart round-trips.
- [ ] Autosave; save as guest and as account; share link with preview image; duplicate from the shared view.
- [ ] Works in Arabic and English with the canvas unmirrored; usable at 360 px wide; 60 fps drag with 20 pieces on a mid-range Android phone.
- [ ] Analytics events fire with the listed properties.
