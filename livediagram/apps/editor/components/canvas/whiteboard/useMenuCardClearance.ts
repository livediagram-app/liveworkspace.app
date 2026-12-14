'use client';

import { useLayoutEffect, useState, type RefObject } from 'react';

// How far a top-docked Draw dock starts from the canvas's left edge (docs/specs/023-draw-mode/draw-mode.md "Where the
// dock sits"): 8px past the right edge of the menu card at the top left (`[data-toolbar-menu]`), whatever that card
// holds. The card carries the menu button, the editor mode switch (named, or its icon alone on a phone) and, on a
// computer, the tab's name, so its width is measured rather than assumed. In the dock's own CSS pixels: the dock
// draws at the toolbar UI scale (`scale`), so a screen length is divided by it. Null until measured (and where there
// is no card), when the dock's class fallbacks hold.
const MENU_CARD_GAP_PX = 8;
// With no menu card (a phone on its side hides it: the header folds away), the dock starts this far in, the margin
// its right edge keeps, instead of clearing a card that is not there.
const NO_CARD_EDGE_PX = 12;

export function menuCardClearance(card: DOMRect, container: DOMRect, scale: number): number {
  return (card.right - container.left + MENU_CARD_GAP_PX) / (scale > 0 ? scale : 1);
}

export function useMenuCardClearance(
  dock: RefObject<HTMLElement | null>,
  scale: number,
  active: boolean,
): number | null {
  const [clearance, setClearance] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!active) return;
    const own = dock.current;
    const container = own?.offsetParent ?? own?.parentElement;
    if (!own || !container) return;
    // The card is looked up on each measure: turning a phone mounts or drops it.
    const measure = () => {
      const now = document.querySelector<HTMLElement>('[data-toolbar-menu]');
      const next = Math.round(
        now
          ? menuCardClearance(now.getBoundingClientRect(), container.getBoundingClientRect(), scale)
          : NO_CARD_EDGE_PX / (scale > 0 ? scale : 1),
      );
      setClearance((prev) => (prev === next ? prev : next));
    };
    measure();
    window.addEventListener('resize', measure);
    const card = document.querySelector<HTMLElement>('[data-toolbar-menu]');
    if (!card || typeof ResizeObserver === 'undefined')
      return () => window.removeEventListener('resize', measure);
    // The card changes width when the tab is renamed or the switch's form changes, and moves when the logo's card
    // before it changes width (its wordmark shows from lg, no header bar): one observer on both, no per-frame work.
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    const logo = card.parentElement?.querySelector<HTMLElement>(':scope > [data-logo-card]');
    if (logo) observer.observe(logo);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [dock, scale, active]);
  return active ? clearance : null;
}
