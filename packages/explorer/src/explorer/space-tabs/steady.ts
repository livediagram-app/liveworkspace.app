'use client';

// Switching a space's tabs keeps the page still (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs",
// Work Tracker 1719: "when I change tab on a space, it jitters the screen, it needs to be seamless and smooth
// transitioning between them"). Measured before the fix: from a page scrolled down, a short tab (Files, an Assets kind,
// the Audit Log while it loads) left the page shorter than the scroll position, so the browser pulled it up and the
// head and tabs jumped by as much as the page had been scrolled. Here the pane is held at least as long as the scroll
// position needs, from the frame the new tab is drawn, and the scroll put back before anything paints. Small: it is
// part of the Explorer's first load.

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { ExplorerView } from '../../views';
import { spaceKeyOf, spaceTabIdOf, spaceTabOfView } from './space';

/** A space's open tab's panel: the incoming tab fades in over the shared micro duration (150 ms), and is simply there
 *  under reduced motion. Keyed by the open tab where it is drawn, so each switch fades. */
export const SPACE_PANEL_CLASS = 'motion-safe:animate-fade-in';

/** Which space's page a view is and which of its tabs (an Assets kind its own): null off a space's tabs. */
export function spaceTabKeyOf(view: ExplorerView): { space: string; tab: string } | null {
  const at = spaceTabOfView(view);
  return at ? { space: spaceKeyOf(at.space), tab: spaceTabIdOf(at.tab, view) } : null;
}

/** Whether a move goes from one of a space's tabs to another of the same space's: a host keeps the scroll position
 *  for it (the site passes Next's `scroll: false`), as the pane is held for it here. */
export function sameSpacePage(from: ExplorerView, to: ExplorerView): boolean {
  const a = spaceTabKeyOf(from);
  const b = spaceTabKeyOf(to);
  return a !== null && b !== null && a.space === b.space;
}

/** The least height the pane can have for the page to stay scrolled to `scrolled` (the page `page` tall with the pane
 *  `pane` tall in it, in a `viewport` tall window): null when it isn't scrolled, or nothing need be held. Held as the
 *  pane's floor, the tab that lands under it (a skeleton, then a list shorter or longer) never pulls the page up. */
export function heldPaneHeight(
  scrolled: number,
  viewport: number,
  page: number,
  pane: number,
): number | null {
  const floor = pane + scrolled + viewport - page;
  return scrolled > 0 && floor > 0 ? Math.ceil(floor) : null;
}

const useLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Lets `pane` go, and where the page was scrolled to `y` (a switch within one space) holds it at the height that keeps
 *  it there and puts the scroll back. */
export function holdPane(pane: HTMLElement, y: number | null): void {
  pane.style.minHeight = '';
  if (y === null) return;
  const held = heldPaneHeight(
    y,
    window.innerHeight,
    document.documentElement.scrollHeight,
    pane.offsetHeight,
  );
  if (held !== null) pane.style.minHeight = `${held}px`;
  // Put back wherever the page was moved by the time the new tab is drawn (shortened, or reset by the router), at
  // once: the page's own smooth scrolling would glide the head back into place.
  if (Math.abs(window.scrollY - y) >= 1) window.scrollTo({ top: y, behavior: 'instant' });
}

/** Holds the pane (`pane`) on a switch between two tabs of one space, so the page never shortens under the scroll
 *  position while the new tab lands, nor after; any other move lets it go. */
export function useSteadyTabSwitch(pane: RefObject<HTMLElement | null>, view: ExplorerView): void {
  // Where the page was scrolled before the switch: read from the scroll events, since by the time the new tab is
  // drawn the browser may already have pulled it up.
  const scrolled = useRef(0);
  const last = useRef<{ space: string; tab: string } | null>(null);
  useEffect(() => {
    const note = () => {
      scrolled.current = window.scrollY;
    };
    note();
    window.addEventListener('scroll', note, { passive: true });
    return () => window.removeEventListener('scroll', note);
  }, []);
  const at = spaceTabKeyOf(view);
  const space = at?.space ?? null;
  const tab = at?.tab ?? null;
  useLayout(() => {
    const el = pane.current;
    const prev = last.current;
    last.current = space && tab ? { space, tab } : null;
    // The same tab drawn again (a lens typed into Files) keeps what it holds.
    if (!el || (prev?.space === space && prev?.tab === tab)) return;
    holdPane(el, space !== null && prev?.space === space ? scrolled.current : null);
  }, [pane, space, tab]);
}
