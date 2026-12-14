// What this browser keeps of the sidebar's views (docs/specs/030-knowledgebase/sidebar-views.md), per knowledgebase:
// the view last chosen, which For You groups are folded, what is snoozed and until when, and when Watching was last
// opened. Read once a knowledgebase, kept in memory after, written through. The Pages and Recent filters are the
// session's alone (module state, never stored).
import { useSyncExternalStore } from 'react';
import {
  readLocalStorageSafe,
  safeJson,
  writeLocalStorageSafe,
} from '@liveworkspace/workbench/lib/local-storage-safe';

export type SidebarView = 'for-you' | 'pages' | 'recent';
// Pages first (sidebar-views.md "The switch", Work Tracker 1692).
export const SIDEBAR_VIEWS: readonly SidebarView[] = ['pages', 'for-you', 'recent'];
export const isSidebarView = (v: unknown): v is SidebarView =>
  typeof v === 'string' && (SIDEBAR_VIEWS as readonly string[]).includes(v);

/** The views a session has, in the switch's order: Pages always, For You and Recent where they are available. */
export function availableViews(has: { forYou: boolean; recent: boolean }): SidebarView[] {
  return SIDEBAR_VIEWS.filter((v) => v === 'pages' || (v === 'for-you' ? has.forYou : has.recent));
}

/** The view shown: the one kept in this browser where this session has it, else Pages. */
export const shownView = (kept: SidebarView | null, views: readonly SidebarView[]): SidebarView =>
  kept && views.includes(kept) ? kept : 'pages';

export type ForYouGroup = 'waiting' | 'due' | 'reading' | 'watching' | 'jump';
/** Folded until the person opens it: Watching (it never counts, so it waits to be asked for). */
const FOLDED_AT_FIRST: readonly ForYouGroup[] = ['watching'];

/** The Pages view's quick filter: `'all'` is none on (sidebar-views.md "Pages": Due and Waiting, no All or Mine chip). */
export type PagesFilter = 'all' | 'due' | 'waiting';
export type RecentFilter = 'everyone' | 'people' | 'agents' | 'me';

type Kept = {
  view: SidebarView | null;
  folded: readonly ForYouGroup[];
  /** Each snoozed occurrence's key and the moment it shows again. */
  snoozed: Readonly<Record<string, number>>;
  watchSeenAt: number;
};

type State = Kept & { pagesFilter: PagesFilter; recentFilter: RecentFilter };

const keyOf = (documentId: string) => `liveknowledge:sidebar-views:${documentId}`;
const states = new Map<string, State>();
const listeners = new Set<() => void>();

function readKept(documentId: string): Kept {
  const stored = readLocalStorageSafe(keyOf(documentId));
  const raw = (stored ? safeJson(stored) : null) as Partial<Kept> | null;
  const snoozed: Record<string, number> = {};
  const now = Date.now();
  if (raw?.snoozed && typeof raw.snoozed === 'object')
    for (const [key, until] of Object.entries(raw.snoozed))
      // A snooze past its Monday is gone, so the kept list never grows.
      if (typeof until === 'number' && until > now) snoozed[key] = until;
  return {
    view: isSidebarView(raw?.view) ? raw.view : null,
    folded: Array.isArray(raw?.folded)
      ? (raw.folded.filter((g: unknown) => typeof g === 'string') as ForYouGroup[])
      : FOLDED_AT_FIRST,
    snoozed,
    watchSeenAt: typeof raw?.watchSeenAt === 'number' ? raw.watchSeenAt : 0,
  };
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
  const { view, folded, snoozed, watchSeenAt } = state;
  if ('view' in next || 'folded' in next || 'snoozed' in next || 'watchSeenAt' in next)
    writeLocalStorageSafe(
      keyOf(documentId),
      JSON.stringify({ view, folded, snoozed, watchSeenAt }),
    );
  for (const listener of [...listeners]) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const EMPTY: State = {
  view: null,
  folded: FOLDED_AT_FIRST,
  snoozed: {},
  watchSeenAt: 0,
  pagesFilter: 'all',
  recentFilter: 'everyone',
};

/** This knowledgebase's kept state in this browser; re-renders as it changes. */
export function useSidebarViewState(documentId: string | null): State {
  return useSyncExternalStore(
    subscribe,
    () => (documentId ? stateOf(documentId) : EMPTY),
    () => EMPTY,
  );
}

/** The next Monday at 09:00 in this browser's time; a Monday before nine is today's nine. */
export function nextMondayNine(now: number): number {
  const at = new Date(now);
  const day = at.getDay();
  const days = day === 1 && at.getHours() < 9 ? 0 : (8 - day) % 7 || 7;
  at.setDate(at.getDate() + days);
  at.setHours(9, 0, 0, 0);
  return at.getTime();
}

export const sidebarViewStore = {
  get: (documentId: string): State => stateOf(documentId),
  setView: (documentId: string, view: SidebarView) => update(documentId, { view }),
  setFolded(documentId: string, group: ForYouGroup, folded: boolean): void {
    const held = stateOf(documentId).folded;
    if (held.includes(group) === folded) return;
    update(documentId, {
      folded: folded ? [...held, group] : held.filter((g) => g !== group),
    });
  },
  snooze(documentId: string, key: string, until: number): void {
    update(documentId, { snoozed: { ...stateOf(documentId).snoozed, [key]: until } });
  },
  unsnooze(documentId: string, key: string): void {
    const { [key]: _gone, ...rest } = stateOf(documentId).snoozed;
    update(documentId, { snoozed: rest });
  },
  seeWatching: (documentId: string, at: number) => update(documentId, { watchSeenAt: at }),
  setPagesFilter: (documentId: string, pagesFilter: PagesFilter) =>
    update(documentId, { pagesFilter }),
  setRecentFilter: (documentId: string, recentFilter: RecentFilter) =>
    update(documentId, { recentFilter }),
  /** For tests: forget every knowledgebase's memory. */
  reset(): void {
    states.clear();
  },
};
