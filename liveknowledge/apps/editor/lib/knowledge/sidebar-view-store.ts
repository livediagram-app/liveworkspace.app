// What this browser keeps of the sidebar's views (docs/specs/030-knowledgebase/sidebar-views.md), per knowledgebase:
// the view last chosen. Read once a knowledgebase, kept in memory after, written through. The Pages and Recent filters
// are the session's alone (module state, never stored). A key kept before For You was removed (Work Tracker 1893) may
// name it, with its folds and snoozes: the view reads as none (so Pages) and the rest is dropped at the next write.
import { useSyncExternalStore } from 'react';
import {
  readLocalStorageSafe,
  safeJson,
  writeLocalStorageSafe,
} from '@liveworkspace/workbench/lib/local-storage-safe';

export type SidebarView = 'pages' | 'recent';
// Pages first (sidebar-views.md "The switch", Work Tracker 1692); no For You (Work Tracker 1893).
export const SIDEBAR_VIEWS: readonly SidebarView[] = ['pages', 'recent'];
export const isSidebarView = (v: unknown): v is SidebarView =>
  typeof v === 'string' && (SIDEBAR_VIEWS as readonly string[]).includes(v);

/** The views a session has, in the switch's order: Pages always, Recent where it is available. */
export function availableViews(has: { recent: boolean }): SidebarView[] {
  return SIDEBAR_VIEWS.filter((v) => v === 'pages' || has.recent);
}

/** The view shown: the one kept in this browser where this session has it, else Pages. */
export const shownView = (kept: SidebarView | null, views: readonly SidebarView[]): SidebarView =>
  kept && views.includes(kept) ? kept : 'pages';

/** The Pages view's quick filter: `'all'` is none on (sidebar-views.md "Pages": Due and Waiting, no All or Mine chip). */
export type PagesFilter = 'all' | 'due' | 'waiting';
export type RecentFilter = 'everyone' | 'people' | 'agents' | 'me';

type Kept = { view: SidebarView | null };

type State = Kept & { pagesFilter: PagesFilter; recentFilter: RecentFilter };

const keyOf = (documentId: string) => `liveknowledge:sidebar-views:${documentId}`;
const states = new Map<string, State>();
const listeners = new Set<() => void>();

function readKept(documentId: string): Kept {
  const stored = readLocalStorageSafe(keyOf(documentId));
  const raw = (stored ? safeJson(stored) : null) as { view?: unknown } | null;
  // Anything else (For You's `'for-you'`, a hand-edited value) is no view: Pages shows.
  return { view: isSidebarView(raw?.view) ? raw.view : null };
}

function stateOf(documentId: string): State {
  let state = states.get(documentId);
  if (!state) {
    state = { ...readKept(documentId), pagesFilter: 'all', recentFilter: 'everyone' };
    states.set(documentId, state);
  }
  return state;
}

function update(documentId: string, next: Partial<State>): void {
  const state = { ...stateOf(documentId), ...next };
  states.set(documentId, state);
  if ('view' in next)
    writeLocalStorageSafe(keyOf(documentId), JSON.stringify({ view: state.view }));
  for (const listener of [...listeners]) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const EMPTY: State = { view: null, pagesFilter: 'all', recentFilter: 'everyone' };

/** This knowledgebase's kept state in this browser; re-renders as it changes. */
export function useSidebarViewState(documentId: string | null): State {
  return useSyncExternalStore(
    subscribe,
    () => (documentId ? stateOf(documentId) : EMPTY),
    () => EMPTY,
  );
}

export const sidebarViewStore = {
  get: (documentId: string): State => stateOf(documentId),
  setView: (documentId: string, view: SidebarView) => update(documentId, { view }),
  setPagesFilter: (documentId: string, pagesFilter: PagesFilter) =>
    update(documentId, { pagesFilter }),
  setRecentFilter: (documentId: string, recentFilter: RecentFilter) =>
    update(documentId, { recentFilter }),
  /** For tests: forget every knowledgebase's memory. */
  reset(): void {
    states.clear();
  },
};
