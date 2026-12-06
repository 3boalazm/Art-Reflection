"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from "react";

import { cartActions } from "@/components/commerce/cart-store";
import { describeConfig } from "@/components/product/describe-config";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import type { ApiProblem } from "@/lib/api/client";
import { toArtworkRef } from "@/lib/catalog/refs";
import type { Artwork, StoreMode } from "@/lib/catalog/types";
import { formatDimensions, formatLength, formatMoney, formatNumber, formatPercent } from "@/lib/format";
import { priceCart } from "@/lib/pricing/cart";
import type { Config, ReferenceData } from "@/lib/pricing/types";
import type { AppLocale } from "@/lib/types";
import {
  FURNITURE_NOUNS,
  ISSUE_MESSAGES,
  WALL_LIMITS,
  blocksCart,
  boundingBox,
  canAddPiece,
  getRoomPreset,
  sizingGuidance,
  type IssueCode,
  type IssueSeverity,
  type WallSpec,
} from "@/lib/walls";
import { fitSuggestion, issuesOf, readingOrder, type StudioAction, type StudioState } from "@/lib/walls/studio-state";
import { cn } from "@/lib/ui/cn";

import { ArrangePanel } from "./ArrangePanel";
import { ArtPanel, ArtThumb, type ArtChoice } from "./ArtPanel";
import { ChecksPanel, type CheckRow, type FitOffer } from "./ChecksPanel";
import { PiecePanel } from "./PiecePanel";
import { StudioCanvas } from "./StudioCanvas";
import { StudioTabs } from "./StudioTabs";
import { SummaryPanel, type AddOutcome, type SummaryTotals } from "./SummaryPanel";
import { WallPanel } from "./WallPanel";
import { createStudioCatalog } from "./studio-catalog";
import { pieceOptions } from "./studio-options";
import { useIsDesktop, useStudioStore, type StartPiece } from "./studio-store";
import { ALL_TABS, TOOL_TABS, isToolTab, type PieceView, type StudioTab, type ToolTab } from "./studio-types";

/** The whole wall is priced as one group, the way the cart will hold it. */
const WALL_GROUP_ID = "wall";

/** The page gutter (`shell`), to let a sticky bar run edge to edge on phones. */
const BLEED = "-mx-[clamp(1.25rem,4vw,3.5rem)] px-[clamp(1.25rem,4vw,3.5rem)]";

const QUICK_START_COUNT = 3;

function issueText(code: IssueCode, wall: WallSpec, locale: AppLocale): string {
  const furniture = wall.furniture ? FURNITURE_NOUNS[wall.furniture.type][locale] : "";
  return ISSUE_MESSAGES[code][locale].replace("{furniture}", furniture);
}

/** The issue codes a refused wall came back with. The response is data from the network, so it is read defensively. */
function returnedCodes(problem: ApiProblem): IssueCode[] {
  const raw = problem.issues;
  if (!Array.isArray(raw)) return [];
  const codes: IssueCode[] = [];
  for (const entry of raw) {
    const code = typeof entry === "object" && entry !== null ? (entry as { code?: unknown }).code : undefined;
    if (typeof code === "string" && code in ISSUE_MESSAGES && !codes.includes(code as IssueCode)) codes.push(code as IssueCode);
  }
  return codes;
}

/**
 * The Wall Studio (04 §5): set the wall, add works, arrange them at real
 * scale, check the result and send the wall to the cart as one group.
 *
 * State lives in a pure reducer (`src/lib/walls/studio-state.ts`); this
 * component turns it into what each panel shows and turns what the customer
 * does back into actions. Prices are quoted here for display only: the cart
 * re-resolves and re-prices every piece on the server.
 */
export function WallStudio({
  artworks,
  reference,
  mode,
  start,
  now,
}: {
  artworks: Artwork[];
  reference: ReferenceData;
  mode: StoreMode;
  /** The piece a product page sent along (`?art=`), already normalised on the server. */
  start: StartPiece | null;
  /** The server's clock (ISO), for bundle rules with dates: the same on the server and in the browser. */
  now: string;
}) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("studio");
  const c = useTranslations("config");
  const baseId = useId();
  const isDesktop = useIsDesktop();

  const catalog = useMemo(() => createStudioCatalog(artworks, reference), [artworks, reference]);
  const { state, store } = useStudioStore(catalog.env, start);
  const { design, selectedId, presetId } = state;
  const { wall, items, layout } = design;

  const [tab, setTab] = useState<StudioTab>("wall");
  const [toolTab, setToolTab] = useState<ToolTab>("wall");
  const [announcement, setAnnouncement] = useState("");
  const [blocked, setBlocked] = useState<"issues" | "needPieces" | null>(null);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [nameError, setNameError] = useState(false);
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<AddOutcome | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // ---- Ids ----
  const tabId = useCallback((name: StudioTab) => `${baseId}-tab-${name}`, [baseId]);
  const panelId = useCallback((name: StudioTab) => `${baseId}-panel-${name}`, [baseId]);
  const pieceDomId = useCallback((id: string) => `${baseId}-piece-${id}`, [baseId]);
  const helpId = `${baseId}-help`;
  const statusId = `${baseId}-status`;
  const checksId = `${baseId}-checks`;
  const outcomeId = `${baseId}-outcome`;
  const nameInputId = `${baseId}-name`;
  const resetId = `${baseId}-reset`;
  const confirmId = `${baseId}-confirm`;
  const pieceHeadingId = `${baseId}-piece-heading`;
  const summaryHeadingId = `${baseId}-summary-heading`;

  // ---- Moving focus after the next paint (to a panel that is only then visible) ----
  const focusTarget = useRef<string | null>(null);
  const [focusTick, requestFocusTick] = useReducer((tick: number) => tick + 1, 0);
  const focusOn = useCallback((id: string) => {
    focusTarget.current = id;
    requestFocusTick();
  }, []);
  useEffect(() => {
    const id = focusTarget.current;
    if (id === null) return;
    focusTarget.current = null;
    document.getElementById(id)?.focus();
  }, [focusTick]);

  // ---- What the design looks like ----
  const labels = useMemo(
    () => ({
      size: c("size"),
      frame: c("frame"),
      mount: c("mount"),
      outerSize: c("outerSize"),
      noFrame: c("noFrame"),
      noMount: c("noMount"),
    }),
    [c],
  );

  const issues = useMemo(() => issuesOf(design, catalog.env), [design, catalog]);

  const quote = useMemo(
    () =>
      priceCart({
        lines: items.flatMap((item) => {
          const artwork = catalog.artwork(item.artworkSlug);
          return artwork
            ? [{ id: item.id, artwork: toArtworkRef(artwork), config: item.config, quantity: 1, groupId: WALL_GROUP_ID }]
            : [];
        }),
        groups: [{ id: WALL_GROUP_ID }],
        ref: reference,
        shipping: null,
        now,
      }),
    [items, catalog, reference, now],
  );

  const pieces = useMemo(() => {
    const flags = new Map<string, IssueSeverity>();
    for (const issue of issues) {
      for (const id of issue.itemIds) {
        if (issue.severity === "error" || !flags.has(id)) flags.set(id, issue.severity);
      }
    }
    const prices = new Map(quote.lines.map((line) => [line.id, line.unitPriceMinor]));
    const views: PieceView[] = [];
    for (const item of items) {
      const artwork = catalog.artwork(item.artworkSlug);
      const framing = catalog.framing(item.artworkSlug, item.config);
      if (!artwork || !framing) continue;
      const { outer } = framing.resolved;
      views.push({
        id: item.id,
        artworkSlug: item.artworkSlug,
        title: artwork.title[locale],
        alt: artwork.alt[locale],
        image: artwork.image,
        framing,
        config: item.config,
        xMm: item.xMm,
        yMm: item.yMm,
        outer,
        summary: describeConfig(c, locale, { size: item.config.size, frameName: framing.frameName, mountName: framing.mountName }),
        sizeText: formatDimensions(outer.w, outer.h, locale),
        priceText: formatMoney(prices.get(item.id) ?? framing.unitPriceMinor, locale),
        flag: flags.get(item.id) ?? null,
      });
    }
    return views;
  }, [items, issues, quote, catalog, locale, c]);

  const orderedPieces = useMemo(() => {
    const byId = new Map(pieces.map((piece) => [piece.id, piece]));
    return readingOrder(pieces).flatMap((id) => byId.get(id) ?? []);
  }, [pieces]);

  const selected = pieces.find((piece) => piece.id === selectedId) ?? null;
  const selectedSlug = selected?.artworkSlug ?? null;
  const selectedConfig = selected?.config ?? null;
  const options = useMemo(
    () => (selectedSlug && selectedConfig ? pieceOptions(catalog, selectedSlug, selectedConfig, locale, labels) : null),
    [catalog, selectedSlug, selectedConfig, locale, labels],
  );

  const choices = useMemo(() => {
    const list: ArtChoice[] = [];
    for (const artwork of catalog.artworks) {
      const config = catalog.env.defaultConfig(artwork.slug);
      const framing = config ? catalog.framing(artwork.slug, config) : null;
      if (!config || !framing) continue;
      list.push({
        slug: artwork.slug,
        title: artwork.title[locale],
        alt: artwork.alt[locale],
        image: artwork.image,
        framing,
        summary: describeConfig(c, locale, { size: config.size, frameName: framing.frameName, mountName: framing.mountName }),
        priceText: formatMoney(framing.unitPriceMinor, locale),
      });
    }
    return list;
  }, [catalog, locale, c]);

  // Keyed on the slugs alone, so a drag (which changes positions only) does not re-render the picker.
  const slugKey = items.map((item) => item.artworkSlug).join("|");
  const counts = useMemo(() => {
    const tally: Record<string, number> = {};
    for (const slug of slugKey === "" ? [] : slugKey.split("|")) tally[slug] = (tally[slug] ?? 0) + 1;
    return tally;
  }, [slugKey]);

  // ---- Checks ----
  const rows = useMemo(() => {
    const titles = new Map(pieces.map((piece) => [piece.id, piece.title]));
    const list: CheckRow[] = [];
    for (const issue of issues) {
      let row = list.find((entry) => entry.code === issue.code);
      if (!row) {
        row = { code: issue.code, severity: issue.severity, text: issueText(issue.code, wall, locale), pieces: [] };
        list.push(row);
      }
      for (const id of issue.itemIds) {
        const title = titles.get(id);
        if (title !== undefined && !row.pieces.some((piece) => piece.id === id)) row.pieces.push({ id, title });
      }
    }
    return list;
  }, [issues, pieces, wall, locale]);

  const errorCount = rows.filter((row) => row.severity === "error").length;
  const warningCount = rows.length - errorCount;
  const hasPieces = pieces.length > 0;
  const tooLarge = issues.some((issue) => issue.code === "GROUP_LARGER_THAN_WALL");

  const fitPlan = useMemo(() => (tooLarge ? fitSuggestion(design, catalog.env) : null), [tooLarge, design, catalog]);
  const fitOffer: FitOffer | null = !tooLarge
    ? null
    : fitPlan
      ? {
          kind: "action",
          label:
            fitPlan.strategy === "tighter-gap"
              ? t("checks.fitGap", { gap: formatLength(fitPlan.gapMm, locale) })
              : t("checks.fitSmaller"),
        }
      : { kind: "none" };

  const statusCounts = [
    errorCount > 0 ? t("checks.errors", { count: errorCount, countText: formatNumber(errorCount, locale) }) : null,
    warningCount > 0 ? t("checks.warnings", { count: warningCount, countText: formatNumber(warningCount, locale) }) : null,
  ].filter((entry): entry is string => entry !== null);
  const statusText = !hasPieces ? t("checks.empty") : statusCounts.length === 0 ? t("checks.clear") : statusCounts.join(" · ");

  // ---- Sizing guidance (04 §6): a tip, never an issue ----
  const bounds = hasPieces && !tooLarge ? boundingBox(pieces) : null;
  const sizing = bounds ? sizingGuidance({ widthMm: bounds.widthMm }, wall) : null;
  let guidance: string | null = null;
  if (sizing && sizing.verdict !== "good") {
    const small = sizing.verdict === "too-small";
    // Whole percent: the tip is a rule of thumb, not a measurement.
    const percent = formatPercent(Math.round(sizing.ratioBps / 100) * 100, locale);
    if (sizing.reference === "furniture" && wall.furniture) {
      const values = {
        percent,
        furniture: FURNITURE_NOUNS[wall.furniture.type][locale],
        min: formatPercent(WALL_LIMITS.furnitureFitMinBps, locale),
        max: formatPercent(WALL_LIMITS.furnitureFitMaxBps, locale),
      };
      guidance = small ? t("guide.furnitureSmall", values) : t("guide.furnitureLarge", values);
    } else {
      guidance = small
        ? t("guide.wallSmall", { percent })
        : t("guide.wallLarge", { clearance: formatLength(WALL_LIMITS.sideClearanceMm, locale) });
    }
  }

  // ---- Price ----
  const group = quote.groups[0];
  const totals: SummaryTotals = {
    subtotalText: formatMoney(quote.subtotalMinor, locale),
    discount:
      group && group.discountMinor > 0
        ? { percentText: formatPercent(group.discountBps, locale), amountText: formatMoney(-group.discountMinor, locale) }
        : null,
    totalText: formatMoney(quote.totalMinor, locale),
    nextTier: group?.nextTier
      ? { piecesNeeded: group.nextTier.piecesNeeded, percentText: formatPercent(group.nextTier.discountBps, locale) }
      : null,
  };

  // ---- The wall's name ----
  const room = presetId ? getRoomPreset(presetId) : undefined;
  const defaultName = room ? t("summary.defaultName", { room: room.name[locale] }) : t("summary.customName");
  const name = nameDraft ?? design.title ?? defaultName;

  // ---- Actions ----
  /** A change to the design: whatever the last attempt to add the wall said no longer describes it. */
  const act = useCallback(
    (action: StudioAction): StudioState => {
      setBlocked(null);
      setOutcome(null);
      return store.dispatch(action);
    },
    [store],
  );

  const titleOf = useCallback((slug: string) => catalog.artwork(slug)?.title[locale] ?? "", [catalog, locale]);

  const positionText = useCallback(
    (next: StudioState, id: string): string => {
      const item = next.design.items.find((entry) => entry.id === id);
      const outer = item ? catalog.env.outerOf(item.artworkSlug, item.config) : null;
      if (!item || !outer) return "";
      return t("canvas.moved", {
        title: titleOf(item.artworkSlug),
        left: formatLength(item.xMm, locale),
        // From the floor up to the piece's lower edge.
        floor: formatLength(next.design.wall.heightMm - item.yMm - outer.h, locale),
      });
    },
    [catalog, locale, t, titleOf],
  );

  const selectTab = useCallback((next: StudioTab) => {
    setTab(next);
    if (isToolTab(next)) setToolTab(next);
  }, []);

  const addWork = useCallback(
    (slug: string) => {
      const config = catalog.env.defaultConfig(slug);
      if (!config) return;
      const next = act({ type: "piece/add", artworkSlug: slug, config });
      const count = formatNumber(next.design.items.length, locale);
      if (next.notice === "MAX_PIECES") {
        setAnnouncement(t("art.limit", { countText: count }));
        return;
      }
      const added = t("canvas.added", { title: titleOf(slug) });
      setAnnouncement(next.notice === "NO_TEMPLATE" ? `${added} ${t("arrange.noTemplate", { countText: count })}` : added);
    },
    [act, catalog, locale, t, titleOf],
  );

  const removePiece = useCallback(
    (id: string): StudioState => {
      const before = store.getSnapshot().design.items.find((item) => item.id === id);
      const next = act({ type: "piece/remove", id });
      if (before) setAnnouncement(t("canvas.removed", { title: titleOf(before.artworkSlug) }));
      return next;
    },
    [act, store, t, titleOf],
  );

  const nudge = useCallback(
    (id: string, dxMm: number, dyMm: number) => {
      const before = store.getSnapshot().design.items.find((item) => item.id === id);
      const next = act({ type: "piece/nudge", id, dxMm, dyMm });
      const after = next.design.items.find((item) => item.id === id);
      if (!before || !after) return;
      const moved = before.xMm !== after.xMm || before.yMm !== after.yMm;
      setAnnouncement(moved ? positionText(next, id) : t("canvas.edge", { title: titleOf(after.artworkSlug) }));
    },
    [act, positionText, store, t, titleOf],
  );

  const selectPiece = useCallback((id: string | null) => store.dispatch({ type: "piece/select", id }), [store]);

  // Canvas
  const canvasOpen = (id: string) => {
    selectPiece(id);
    // On phones the piece's controls are a tab away: bring them up.
    if (!isDesktop) setTab("piece");
  };
  const canvasPlace = (id: string, xMm: number, yMm: number, fine: boolean) =>
    act({ type: "piece/place", id, xMm, yMm, snapMm: fine ? WALL_LIMITS.nudgeFineMm : WALL_LIMITS.snapMm });
  const canvasMoveEnd = (id: string) => setAnnouncement(positionText(store.getSnapshot(), id));
  const canvasNudge = (id: string, dxMm: number, dyMm: number) => {
    nudge(id, dxMm, dyMm);
    // Reading order can change as a piece passes another, and the browser drops focus from a node that is moved.
    focusOn(pieceDomId(id));
  };
  const canvasRemove = (id: string) => {
    const order = orderedPieces.map((piece) => piece.id);
    const index = order.indexOf(id);
    const neighbour = order[index + 1] ?? order[index - 1];
    removePiece(id);
    focusOn(neighbour ? pieceDomId(neighbour) : statusId);
  };

  // Panels
  const panelRemove = (id: string) => {
    removePiece(id);
    focusOn(panelId("piece"));
  };
  const panelConfig = (id: string, config: Config) => act({ type: "piece/config", id, config });
  const showPiece = (id: string) => {
    selectPiece(id);
    focusOn(pieceDomId(id));
  };

  const setPreset = useCallback((id: string) => void act({ type: "wall/preset", presetId: id }), [act]);
  const setSize = useCallback((size: { widthMm?: number; heightMm?: number }) => void act({ type: "wall/size", ...size }), [act]);
  const setColor = useCallback((colorHex: string) => void act({ type: "wall/color", colorHex }), [act]);
  const setFurniture = useCallback((show: boolean) => void act({ type: "wall/furniture", show }), [act]);
  const setTemplate = useCallback((templateId: string) => void act({ type: "layout/template", templateId }), [act]);
  const setGap = useCallback((gapMm: number) => void act({ type: "layout/gap", gapMm }), [act]);
  const recentre = useCallback(() => void act({ type: "layout/recenter" }), [act]);
  const applyFit = () => void act({ type: "fit/apply" });

  const changeName = (value: string) => {
    setNameDraft(value);
    setNameError(false);
    store.dispatch({ type: "title", title: value.replace(/\s+/g, " ").trim() });
  };

  const openSummary = (focusId: string) => {
    setTab("summary");
    focusOn(focusId);
  };

  const browseArt = () => {
    selectTab("art");
    focusOn(tabId("art"));
  };

  const startOver = () => {
    act({ type: "reset" });
    setNameDraft(null);
    setNameError(false);
    setConfirmReset(false);
    setAnnouncement("");
    focusOn(resetId);
  };

  function describeProblem(problem: ApiProblem): AddOutcome {
    const failed = (detail: string): AddOutcome => ({ ok: false, title: t("errors.title"), detail, issues: [] });
    switch (problem.code) {
      case "WALL_INVALID":
        return {
          ok: false,
          title: t("errors.wallInvalid"),
          detail: null,
          issues: returnedCodes(problem).map((code) => issueText(code, wall, locale)),
        };
      case "CART_LIMIT":
        return failed(problem.reason === "TOO_MANY_WALLS" ? t("errors.tooManyWalls") : t("errors.cartFull"));
      case "PIECE_UNAVAILABLE":
        return failed(t("errors.unavailable"));
      case "RATE_LIMITED":
        return failed(t("errors.rateLimited"));
      case "NETWORK":
        return failed(t("errors.network"));
      default:
        return failed(t("errors.internal"));
    }
  }

  async function addToCart() {
    if (pending) return;
    const current = store.getSnapshot().design;
    // Never a silent refusal: the button always answers, and focus goes to the reason.
    if (current.items.length === 0) {
      setBlocked("needPieces");
      openSummary(checksId);
      return;
    }
    if (blocksCart(issuesOf(current, catalog.env))) {
      setBlocked("issues");
      openSummary(checksId);
      return;
    }
    const wallName = name.replace(/\s+/g, " ").trim();
    if (wallName === "") {
      setNameError(true);
      openSummary(nameInputId);
      return;
    }
    setBlocked(null);
    setOutcome(null);
    setPending(true);
    // Only what was chosen is sent: slugs, configurations and positions. The server works out sizes and prices itself.
    const result = await cartActions.addWall({ name: wallName, design: current });
    setPending(false);
    setOutcome(result.ok ? { ok: true } : describeProblem(result.problem));
    openSummary(outcomeId);
  }

  // ---- Text ----
  const canvasLabel = t("canvas.label", {
    count: pieces.length,
    countText: formatNumber(pieces.length, locale),
    size: formatDimensions(wall.widthMm, wall.heightMm, locale),
  });
  const keysHelp = t.rich("canvas.keysHelp", {
    step: formatLength(WALL_LIMITS.snapMm, locale),
    largeStep: formatLength(WALL_LIMITS.nudgeLargeMm, locale),
    key: (chunks) => <bdi className="font-semibold">{chunks}</bdi>,
  });
  const tabLabels: Record<StudioTab, string> = {
    wall: t("tabs.wall"),
    art: t("tabs.art"),
    arrange: t("tabs.arrange"),
    piece: t("tabs.piece"),
    summary: t("tabs.summary"),
  };
  const quickStart = choices.slice(0, QUICK_START_COUNT);
  const canAdd = canAddPiece(items.length);

  const toolPanel = (name: ToolTab) => cn("pt-6 pb-10", tab === name ? "block" : "hidden", toolTab === name ? "lg:block" : "lg:hidden");
  const statusTone = errorCount > 0 ? "text-error" : warningCount > 0 ? "text-warning" : "text-ink-2";
  const statusIcon = errorCount > 0 ? "alert" : warningCount > 0 ? "info" : "check";

  return (
    <div className="shell mt-8 flex flex-col md:mt-10 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)_17rem] lg:items-start lg:gap-x-6 lg:pb-24 xl:grid-cols-[18rem_minmax(0,1fr)_20rem] xl:gap-x-8">
      {/* Moves and checks, said once and politely to assistive technology. */}
      <div className="sr-only" aria-live="polite">
        <p>{announcement}</p>
        <p>{hasPieces ? statusText : null}</p>
      </div>

      {/* Tools: on the inline-start side from `lg` up, under the wall on phones. */}
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        <StudioTabs
          tabs={isDesktop ? TOOL_TABS : ALL_TABS}
          selected={isDesktop ? toolTab : tab}
          label={t("tabs.label")}
          labels={tabLabels}
          rtl={locale === "ar"}
          tabId={tabId}
          panelId={panelId}
          onSelect={selectTab}
        />
        <div role="tabpanel" id={panelId("wall")} aria-labelledby={tabId("wall")} className={toolPanel("wall")}>
          <WallPanel
            wall={wall}
            presetId={presetId}
            locale={locale}
            onPreset={setPreset}
            onSize={setSize}
            onColor={setColor}
            onFurniture={setFurniture}
          />
        </div>
        <div role="tabpanel" id={panelId("art")} aria-labelledby={tabId("art")} className={toolPanel("art")}>
          <ArtPanel choices={choices} counts={counts} canAdd={canAdd} pieceCount={items.length} locale={locale} onAdd={addWork} />
        </div>
        <div role="tabpanel" id={panelId("arrange")} aria-labelledby={tabId("arrange")} className={toolPanel("arrange")}>
          <ArrangePanel
            count={items.length}
            mode={layout.mode}
            templateId={layout.template}
            gapMm={layout.gapMm}
            guidance={guidance}
            locale={locale}
            onTemplate={setTemplate}
            onGap={setGap}
            onRecenter={recentre}
          />
        </div>
      </div>

      {/* The wall: first and sticky on phones (its children join the page column), the sticky middle column from `lg` up. */}
      <div className="contents lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:block lg:min-w-0 lg:self-start lg:[@media(max-height:640px)]:static">
        <div
          className={cn(
            "sticky top-16 z-20 order-first border-b border-line bg-ground py-3 max-lg:[@media(max-height:520px)]:static lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0",
            BLEED,
          )}
        >
          <StudioCanvas
            wall={wall}
            pieces={orderedPieces}
            selectedId={selectedId}
            label={canvasLabel}
            widthText={formatLength(wall.widthMm, locale)}
            heightText={formatLength(wall.heightMm, locale)}
            describedBy={helpId}
            pieceDomId={pieceDomId}
            compact={!hasPieces}
            onSelect={selectPiece}
            onOpen={canvasOpen}
            onPlace={canvasPlace}
            onMoveEnd={canvasMoveEnd}
            onNudge={canvasNudge}
            onRemove={canvasRemove}
          />
        </div>

        <div className="order-first pt-3 pb-2 lg:pb-0">
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <button
              type="button"
              id={statusId}
              onClick={() => openSummary(checksId)}
              className="inline-flex min-h-11 items-center gap-2 text-start text-[0.9375rem] font-medium underline decoration-line-strong underline-offset-4 transition-[text-decoration-color] duration-(--duration-hover) ease-out hover:decoration-ink active:decoration-ink"
            >
              <Icon name={statusIcon} className={cn("size-4", statusTone)} />
              <span>{statusText}</span>
            </button>
            <Button
              id={resetId}
              variant="quiet"
              aria-expanded={confirmReset}
              aria-controls={confirmId}
              onClick={() => {
                setConfirmReset(true);
                focusOn(confirmId);
              }}
            >
              <Icon name="undo" className="size-4" />
              {t("arrange.startOver")}
            </Button>
          </div>

          {confirmReset ? (
            <div
              id={confirmId}
              role="group"
              tabIndex={-1}
              aria-label={t("arrange.startOver")}
              className="motion-sheet mt-2 border border-line-strong bg-surface p-4 outline-offset-4"
            >
              <p className="text-[0.9375rem]">{t("arrange.startOverConfirm")}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                <Button variant="secondary" onClick={startOver}>
                  {t("arrange.startOverYes")}
                </Button>
                <Button
                  variant="quiet"
                  onClick={() => {
                    setConfirmReset(false);
                    focusOn(resetId);
                  }}
                >
                  {t("arrange.startOverNo")}
                </Button>
              </div>
            </div>
          ) : null}

          {hasPieces ? (
            <p id={helpId} className="label-text mt-1">
              {t("canvas.dragHelp")} <span className="hidden lg:inline">{keysHelp}</span>
            </p>
          ) : choices.length === 0 ? (
            <Notice className="mt-3" title={t("art.catalogEmptyTitle")}>
              {t("art.catalogEmptyBody")}
            </Notice>
          ) : (
            <section aria-labelledby={`${baseId}-empty`} className="mt-3 border-t border-line pt-4">
              <h2 id={`${baseId}-empty`} className="display-sm">
                {t("canvas.emptyTitle")}
              </h2>
              <p className="mt-1 text-[0.9375rem] text-ink-2">{t("canvas.emptyBody")}</p>
              <ul className="mt-4 grid grid-cols-3 gap-3">
                {quickStart.map((choice) => (
                  <li key={choice.slug} className="flex min-w-0 flex-col">
                    <ArtThumb choice={choice} className="flex aspect-square items-center justify-center bg-tile" />
                    <p className="mt-2 mb-2 text-sm leading-snug font-semibold">{choice.title}</p>
                    <Button
                      variant="secondary"
                      block
                      className="mt-auto px-2!"
                      aria-label={t("art.addNamed", { title: choice.title })}
                      onClick={() => addWork(choice.slug)}
                    >
                      <Icon name="plus" className="size-4" />
                      {t("art.add")}
                    </Button>
                  </li>
                ))}
              </ul>
              <Button variant="quiet" className="mt-2" onClick={browseArt}>
                {t("canvas.emptyCta")}
                <Icon name="arrow" directional className="size-4" />
              </Button>
            </section>
          )}
        </div>
      </div>

      {/* The selected piece and the summary: two more tabs on phones, a column of their own from `lg` up. */}
      <div className="min-w-0 lg:col-start-3 lg:row-start-1">
        <div
          id={panelId("piece")}
          role={isDesktop ? "region" : "tabpanel"}
          aria-labelledby={isDesktop ? pieceHeadingId : tabId("piece")}
          tabIndex={-1}
          className={cn("scroll-mt-[52svh] pt-6 pb-10 outline-offset-4 lg:block lg:scroll-mt-28 lg:pt-0", tab === "piece" ? "block" : "hidden")}
        >
          <h2 id={pieceHeadingId} className="display-sm mb-3 hidden lg:block">
            {t("tabs.piece")}
          </h2>
          <PiecePanel
            piece={selected}
            pieces={orderedPieces}
            options={options}
            labels={labels}
            locale={locale}
            onSelect={selectPiece}
            onConfig={panelConfig}
            onNudge={nudge}
            onRemove={panelRemove}
          />
        </div>

        <div
          id={panelId("summary")}
          role={isDesktop ? undefined : "tabpanel"}
          aria-labelledby={isDesktop ? undefined : tabId("summary")}
          className={cn("flex-col gap-8 pt-6 pb-10 lg:flex lg:border-t lg:border-line lg:pt-8 lg:pb-0", tab === "summary" ? "flex" : "hidden")}
        >
          <ChecksPanel
            id={checksId}
            rows={rows}
            errorCount={errorCount}
            warningCount={warningCount}
            hasPieces={hasPieces}
            blocked={blocked}
            fit={fitOffer}
            locale={locale}
            onShow={showPiece}
            onFit={applyFit}
          />
          <div className="border-t border-line pt-8">
            <SummaryPanel
              headingId={summaryHeadingId}
              pieces={orderedPieces}
              totals={totals}
              preview={mode === "preview"}
              name={name}
              nameInputId={nameInputId}
              nameError={nameError}
              pending={pending}
              outcome={outcome}
              outcomeId={outcomeId}
              locale={locale}
              onName={changeName}
              onAdd={() => void addToCart()}
            />
          </div>
        </div>
      </div>

      {/* Phones: the total and the one primary action stay within reach. Sticky, not fixed, so it rests above the footer instead of covering it. */}
      <div
        className={cn(
          "sticky bottom-0 z-30 flex items-center justify-between gap-4 border-t border-line bg-ground pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden",
          BLEED,
        )}
      >
        <p className="min-w-0 leading-tight">
          <span className="block text-xs text-ink-2">{t("summary.total")}</span>
          <span key={totals.totalText} className="motion-tick block font-semibold whitespace-nowrap tabular-nums">
            {totals.totalText}
          </span>
        </p>
        <Button className="px-4!" loading={pending} onClick={() => void addToCart()}>
          {t("summary.add")}
        </Button>
      </div>
    </div>
  );
}
