'use client';

// Catch Up's last visit (docs/specs/026-plan/catch-up.md "The range"; blueprint catch-up.md C4): kept per person per
// plan on this device, set when the plan is closed (the page hidden for good, another plan opened in its place, the
// editor gone) or Mark All Seen is pressed, never when it opens, so the badge survives a reload.
//
// The visit this page load opened on is held for the page's life, so a close written while the plan is still open (a
// remount, a second tab of the same plan closing) never empties the badge under the reader; Mark All Seen moves both.

import { useEffect, useSyncExternalStore } from 'react';

export const CATCH_UP_VISIT_KEY = 'liveplanner:catch-up:v1';

const keyOf = (personId: string, planId: string) => `${CATCH_UP_VISIT_KEY}:${personId}:${planId}`;
const listeners = new Set<() => void>();
// The last visit each plan opened on in this page load (null: a first visit), by storage key.
const opened = new Map<string, number | null>();
// A close waiting a tick, by storage key: a remount of the same plan (React's own check in development) takes it back.
const closing = new Map<string, ReturnType<typeof setTimeout>>();

/** The stored last visit, or null: none yet, malformed, or no storage. */
export function readLastVisit(personId: string, planId: string): number | null {
  try {
    const raw = window.localStorage.getItem(keyOf(personId, planId));
    const at = raw === null ? NaN : Number(raw);
    return Number.isFinite(at) && at > 0 ? at : null;
  } catch {
    return null;
  }
}

function store(personId: string, planId: string, at: number): void {
  try {
    window.localStorage.setItem(keyOf(personId, planId), String(Math.floor(at)));
  } catch {
    // Storage full or off: the next visit reads as a first one.
  }
}

/** Mark All Seen: the last visit is now, for this page load too. */
export function markAllSeen(personId: string, planId: string, at = Date.now()): void {
  store(personId, planId, at);
  opened.set(keyOf(personId, planId), at);
  for (const l of listeners) l();
}

/** The visit this page load opened the plan on, read once from storage. */
export function openedVisit(personId: string, planId: string): number | null {
  const key = keyOf(personId, planId);
  if (!opened.has(key)) opened.set(key, readLastVisit(personId, planId));
  return opened.get(key) ?? null;
}

/** Forgets what this page load held (a test's fresh start). */
export function forgetOpenedVisits(): void {
  opened.clear();
  for (const t of closing.values()) clearTimeout(t);
  closing.clear();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The last visit the reader's Catch Up counts from: the one this page load opened on, or Mark All Seen's. Null for a
 *  first visit, or while the person is not known yet. */
export function useLastVisit(personId: string | null, planId: string | null): number | null {
  return useSyncExternalStore(
    subscribe,
    () => (personId && planId ? openedVisit(personId, planId) : null),
    () => null,
  );
}

/** Sets the last visit as the plan is closed: the page hidden for good (`pagehide`), or this plan left for another or
 *  the editor unmounted. Never on mount. */
export function useLastVisitOnClose(personId: string | null, planId: string | null): void {
  useEffect(() => {
    if (!personId || !planId) return;
    const key = keyOf(personId, planId);
    // What the page opened on is read before any close of this page load can write.
    openedVisit(personId, planId);
    const pending = closing.get(key);
    if (pending !== undefined) {
      clearTimeout(pending);
      closing.delete(key);
    }
    const close = () => store(personId, planId, Date.now());
    window.addEventListener('pagehide', close);
    return () => {
      window.removeEventListener('pagehide', close);
      closing.set(
        key,
        setTimeout(() => {
          closing.delete(key);
          close();
        }, 0),
      );
    };
  }, [personId, planId]);
}
