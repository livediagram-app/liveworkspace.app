'use client';

// Diagram Check's latest look at the tab on show (docs/specs/008-canvas/diagram-check.md "How it checks"): one small
// store the icon's count and the tool's view both read, filled by useDiagramCheckRunner once the tab has been still
// for CHECK_SETTLE_MS and the browser is idle. The lint and the fixes load as a chunk of their own the first time.

import { useEffect, useSyncExternalStore } from 'react';
import type { DiagramCheck } from '@livediagram/diagram-lint';
import type { Tab } from '@livediagram/document';

/** How long the tab must be still before it is checked again. */
export const CHECK_SETTLE_MS = 600;
/** The longest an idle browser is waited for after that. */
export const CHECK_IDLE_TIMEOUT_MS = 1000;

export type CheckedTab = { tabId: string; check: DiagramCheck };

let current: CheckedTab | null = null;
const listeners = new Set<() => void>();
// Runs a check now, skipping the wait (after a fix); set while a runner is mounted.
let runNow: (() => void) | null = null;

function publish(next: CheckedTab | null) {
  if (next === current) return;
  current = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** The latest check, or null before the first (or with no runner). */
export function useDiagramCheck(): CheckedTab | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}

/** Checks the tab at once (a fix has just landed), rather than after the settle. */
export function recheckNow(): void {
  runNow?.();
}

/** For tests: forget the latest check. */
export function resetDiagramCheck(): void {
  publish(null);
}

const loadEngine = () => import('./diagram-check-engine');

type Idle = { cancel: () => void };
function whenIdle(run: () => void): Idle {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(run, { timeout: CHECK_IDLE_TIMEOUT_MS });
    return { cancel: () => window.cancelIdleCallback(handle) };
  }
  const handle = window.setTimeout(run, 0);
  return { cancel: () => window.clearTimeout(handle) };
}

/** Keeps the store's check in step with `tab` (null: nothing is checked, and the store empties). Every edit makes a
 *  new tab object, so each restarts the wait; a drag or typing that goes on never reaches a check. */
export function useDiagramCheckRunner(tab: Tab | null): void {
  useEffect(() => {
    if (!tab) {
      publish(null);
      return;
    }
    let live = true;
    let idle: Idle | null = null;
    const run = () => {
      void loadEngine().then(
        (engine) => {
          if (live) publish({ tabId: tab.id, check: engine.checkTab(tab) });
        },
        // A chunk that cannot load (offline) leaves the last check standing; the next edit tries again.
        () => {},
      );
    };
    const timer = window.setTimeout(() => {
      idle = whenIdle(run);
    }, CHECK_SETTLE_MS);
    runNow = () => {
      window.clearTimeout(timer);
      idle?.cancel();
      run();
    };
    return () => {
      live = false;
      window.clearTimeout(timer);
      idle?.cancel();
      runNow = null;
    };
  }, [tab]);
}

// The finding a phone is peeking at (diagram-check.md "On a phone"): Tools steps aside so the canvas shows it, and a
// small bar at the foot holds the finding and the way back. Null: the list shows.
let peeking: string | null = null;
const peekListeners = new Set<() => void>();

/** Peeks at the finding with this key, or back to the list with null. */
export function setDiagramCheckPeek(key: string | null): void {
  if (key === peeking) return;
  peeking = key;
  peekListeners.forEach((l) => l());
}

const subscribePeek = (l: () => void) => {
  peekListeners.add(l);
  return () => void peekListeners.delete(l);
};

/** The key of the finding being peeked at, or null. */
export function useDiagramCheckPeek(): string | null {
  return useSyncExternalStore(
    subscribePeek,
    () => peeking,
    () => null,
  );
}
