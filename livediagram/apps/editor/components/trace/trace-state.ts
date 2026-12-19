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

// An id in an attribute selector, its quotes and backslashes escaped.
const esc = (id: string) => id.replace(/["\\]/g, '\\$&');
const rideOf = (id: string) => `[data-ride-id="${esc(id)}"]`;
const boxOf = (id: string) => `[data-element-id="${esc(id)}"]`;

/** The boxes Trace rings on the canvas, by the panel's colour for each (trace.md "On the canvas"). */
export type TraceRings = {
  /** The traced box, and with routes the second box: the brand's sky. */
  ends: readonly string[];
  /** What it depends on (and a route's hops): violet. */
  dependsOn: readonly string[];
  /** What it affects: teal. */
  affects: readonly string[];
};

/** The rings' colours: the same hues as the panel's tiles and rows (sky 500, violet 500, teal 500), mid-tones that
 *  read on a light canvas and a dark one alike. */
export const TRACE_RING_COLOURS = {
  ends: '#0ea5e9',
  dependsOn: '#8b5cf6',
  affects: '#14b8a6',
} as const;

const RING_ORDER = ['affects', 'dependsOn', 'ends'] as const;

/** The stylesheet that fades every element on the canvas but `kept` (null or empty: none), and rings the boxes in
 *  `rings`. Keyed by the canvas's own `data-ride-id` and `data-element-id` on each element's nodes, so no element
 *  renders again for it; selection grips are left alone. An outline just outside the box, so its own fill and border
 *  never change; later rules win, so a box on both sides wears violet and a traced box sky. */
export function traceFadeCss(kept: ReadonlySet<string> | null, rings?: TraceRings): string {
  if (!kept || kept.size === 0) return '';
  // No transition: one would replace the transitions some nodes already carry (a board's insert-shift easing).
  const root = '[data-canvas-a11y-root]';
  const nodes = `${root} [data-ride-id]:not([data-grips-for])`;
  const rules = [
    `${nodes}:not(:is(${[...kept].map(rideOf).join(',')})) { opacity: ${TRACE_FADE_OPACITY} !important; }`,
  ];
  if (rings)
    for (const side of RING_ORDER) {
      const ids = rings[side];
      if (!ids.length) continue;
      const width = side === 'ends' ? 3 : 2.5;
      rules.push(
        `${root} :is(${ids.map(boxOf).join(',')}) { outline: ${width}px solid ${TRACE_RING_COLOURS[side]} !important; outline-offset: ${side === 'ends' ? 4 : 3}px; }`,
      );
    }
  return rules.join('\n');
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
