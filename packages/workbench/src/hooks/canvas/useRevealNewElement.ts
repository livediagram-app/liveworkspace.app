// On a phone an element just added scrolls into view, each editor's docs/specs/008-canvas/canvas-and-palette.md.
import { useEffect, useEffectEvent, useRef } from 'react';
import { OVERVIEW_ZOOM_BREAKPOINT_PX } from '../../lib/editor-viewport-defaults';
import type { Selection } from '../../lib/selection-store';
import type { ScrollIntoView } from './useCanvasView';

type Boxed = { x: number; y: number; width: number; height: number };

/** `boxToReveal` is the box to bring into view for the added element: null leaves the view alone. */
export function useRevealNewElement<E extends { id: string }>(
  deps: {
    activeTab: { elements: readonly E[] };
    // Read when the board changes: the add handlers select what they create, in the same event, so the store already
    // holds it.
    readSelection: () => Selection;
  },
  scrollIntoView: ScrollIntoView,
  boxToReveal: (element: E) => Boxed | null,
): void {
  // Mobile: when a new element is added (the add handlers select it),
  // scroll it into view if it isn't fully visible. Tracks the id set so a
  // move / resize / remote change doesn't trigger it.
  const prevIdsRef = useRef<Set<string>>(new Set());
  const offFirstRunRef = useRef(true);
  // The scroll is the response, not a trigger: an effect event.
  const scrollToNew = useEffectEvent((x: number, y: number, w: number, h: number) =>
    scrollIntoView(x, y, w, h),
  );
  useEffect(() => {
    const els = deps.activeTab.elements;
    const ids = new Set(els.map((el) => el.id));
    const prev = prevIdsRef.current;
    prevIdsRef.current = ids;
    // Seed on the first run (tab load) without scrolling.
    if (offFirstRunRef.current) {
      offFirstRunRef.current = false;
      return;
    }
    if (window.innerWidth > OVERVIEW_ZOOM_BREAKPOINT_PX) return;
    const sel = deps.readSelection().selectedId;
    if (!sel || prev.has(sel)) return;
    const el = els.find((e) => e.id === sel);
    const box = el && boxToReveal(el);
    if (!box) return;
    scrollToNew(box.x, box.y, box.width, box.height);
  }, [deps.activeTab.elements, deps, boxToReveal]);
}
