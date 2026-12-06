"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import {
  createStudioState,
  reduceStudio,
  restoreStudio,
  serializeStudio,
  type ItemConfig,
  type StudioAction,
  type StudioEnv,
  type StudioState,
} from "@/lib/walls/studio-state";

/**
 * The Studio's state for one page visit. The reducer (`studio-state.ts`) is
 * the only thing that changes a design; this keeps the current state, hands
 * it to React and saves the design in this browser.
 *
 * The server renders the default wall (plus the piece a product page sent).
 * `useSyncExternalStore` hydrates with that same state and only then switches
 * to what was saved here, so the first paint never disagrees with the HTML.
 */

/** Versioned: a save from an older shape is ignored, never misread. */
const STORAGE_KEY = "ar:wall-studio:v1";
const SAVE_DELAY_MS = 250;

/** The piece a product page's "See it on your wall" link asks for. */
export interface StartPiece {
  artworkSlug: string;
  config: ItemConfig;
}

export interface StudioStore {
  subscribe(listener: () => void): () => void;
  getSnapshot(): StudioState;
  getServerSnapshot(): StudioState;
  /** Applies one action and returns the state after it. */
  dispatch(action: StudioAction): StudioState;
  /** Writes a pending save now. */
  flush(): void;
  /** Saves the start piece with the design and takes it out of the address, so a reload does not add it twice. */
  settleStart(): void;
}

function readSaved(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage can be blocked (private mode, a strict policy): the Studio then simply starts fresh.
    return null;
  }
}

function writeSaved(state: StudioState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeStudio(state));
  } catch {
    // Nothing to do: the design still lives in this tab.
  }
}

export function createStudioStore(env: StudioEnv, start: StartPiece | null): StudioStore {
  const withStart = (state: StudioState): StudioState =>
    start ? reduceStudio(state, { type: "piece/add", artworkSlug: start.artworkSlug, config: start.config }, env) : state;

  const serverState = withStart(createStudioState());
  const inBrowser = typeof window !== "undefined";
  const restored = inBrowser ? restoreStudio(readSaved(), env) : null;
  // The start piece joins a restored design rather than replacing it.
  let state = restored ? withStart(restored) : serverState;

  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let dirty = false;

  function flush() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (dirty && inBrowser) {
      dirty = false;
      writeSaved(state);
    }
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => state,
    getServerSnapshot: () => serverState,
    dispatch(action) {
      const next = reduceStudio(state, action, env);
      if (next === state) return state;
      const designChanged = next.design !== state.design || next.presetId !== state.presetId;
      state = next;
      if (designChanged && inBrowser) {
        // A drag changes the design on every pointer move: one write once it pauses.
        dirty = true;
        if (timer !== null) clearTimeout(timer);
        timer = setTimeout(flush, SAVE_DELAY_MS);
      }
      for (const listener of listeners) listener();
      return state;
    },
    flush,
    settleStart() {
      if (!start || !inBrowser) return;
      dirty = true;
      flush();
      if (window.location.search !== "") {
        window.history.replaceState(null, "", window.location.pathname);
      }
    },
  };
}

export function useStudioStore(env: StudioEnv, start: StartPiece | null): { state: StudioState; store: StudioStore } {
  const [store] = useState(() => createStudioStore(env, start));
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);

  useEffect(() => {
    store.settleStart();
    // Leaving the page (to the cart, say) must not lose the last quarter second of changes.
    return () => store.flush();
  }, [store]);

  return { state, store };
}

function subscribeToMedia(query: string) {
  return (listener: () => void) => {
    const media = window.matchMedia(query);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  };
}

const DESKTOP_QUERY = "(min-width: 1024px)";
const subscribeDesktop = subscribeToMedia(DESKTOP_QUERY);

/**
 * True from the `lg` breakpoint up. Layout is CSS; this only decides which
 * tabs exist, so assistive technology is not told about tabs that are not shown.
 * False on the server and for the first paint.
 */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}
