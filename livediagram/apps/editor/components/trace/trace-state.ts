'use client';

// Trace's small pieces of state (docs/specs/008-canvas/trace.md "Picking", "On the canvas", "On a phone"): which boxes
// the selection picks, the stylesheet that fades the rest of the tab, and whether a phone is peeking at the canvas
// (the Tools row reads that to step aside, so it lives outside the view).

import { useSyncExternalStore } from 'react';

/** What the canvas keeps of the faded elements' opacity. */
export const TRACE_FADE_OPACITY = 0.15;

/** The box traced, and the second box whose routes are listed (null: none). */
export type TracePick = { root: string | null; target: string | null };

export const NO_PICK: TracePick = { root: null, target: null };

/** What a selection makes of the pick: one box traces it; exactly two boxes list the routes from the traced one (or,
 *  with neither traced, the first picked) to the other; anything else (nothing, arrows, several) keeps the pick. */
export function pickFromSelection(
  prev: TracePick,
  selection: { selectedId: string | null; multiSelectedIds: ReadonlySet<string> },
  isBox: (id: string) => boolean,
): TracePick {
  const picked = selection.multiSelectedIds.size
    ? [...selection.multiSelectedIds]
    : selection.selectedId
      ? [selection.selectedId]
      : [];
  if (picked.length === 0 || !picked.every(isBox)) return prev;
  if (picked.length === 1) {
    const [root] = picked as [string];
    return prev.root === root && prev.target === null ? prev : { root, target: null };
  }
  if (picked.length !== 2) return prev;
  const [a, b] = picked as [string, string];
  const next = prev.root === b ? { root: b, target: a } : { root: a, target: b };
  return prev.root === next.root && prev.target === next.target ? prev : next;
}

// An attribute selector for one id, its quotes and backslashes escaped.
const rideOf = (id: string) => `[data-ride-id="${id.replace(/["\\]/g, '\\$&')}"]`;

/** The stylesheet that fades every element on the canvas but `kept` (null or empty: none). Keyed by the canvas's own
 *  `data-ride-id` on each element's nodes, so no element renders again for it; selection grips are left alone. */
export function traceFadeCss(kept: ReadonlySet<string> | null): string {
  if (!kept || kept.size === 0) return '';
  // No transition: one would replace the transitions some nodes already carry (a board's insert-shift easing).
  const nodes = '[data-canvas-a11y-root] [data-ride-id]:not([data-grips-for])';
  return `${nodes}:not(:is(${[...kept].map(rideOf).join(',')})) { opacity: ${TRACE_FADE_OPACITY} !important; }`;
}

// A phone peeking at the canvas past Tools (trace.md "On a phone").
let peeking = false;
const listeners = new Set<() => void>();

/** Peeks at the canvas (Tools steps aside), or back to the view. */
export function setTracePeek(next: boolean): void {
  if (next === peeking) return;
  peeking = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Whether a phone is peeking at the canvas. */
export function useTracePeek(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => peeking,
    () => false,
  );
}
