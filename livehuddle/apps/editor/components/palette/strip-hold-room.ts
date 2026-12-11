// The avatar strip leaves room for the building strip (docs/specs/007-editor/toolbar-layout.md "The toggle holds its
// place"): pressed with the pointer, Edit brings the building strip in where the avatar strip started, so the toggle
// stays under the pointer. Centred, the narrower avatar strip can start so far right that the wider building strip,
// started there, would run under the corner card (about 1000 to 1060 px wide), and the hold had to move the toggle.
// There the avatar strip stands left of centre by that overrun. The building strip keeps its width on its card as it
// last showed, since it stays mounted, hidden, while walking.
import { useLayoutEffect, type RefObject } from 'react';

/** On the building strip's card: its width on screen as it last showed, in screen px. */
export const STRIP_WIDTH_ATTR = 'data-strip-width';

/** Keeps the card's width on screen in `data-strip-width` while it shows (a hidden card keeps its last). */
export function useKeepStripWidth(cardRef: RefObject<HTMLElement | null>, enabled: boolean) {
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!enabled || !card || typeof ResizeObserver === 'undefined') return;
    const keep = () => {
      const width = card.getBoundingClientRect().width;
      if (width > 0) card.setAttribute(STRIP_WIDTH_ATTR, String(Math.ceil(width)));
    };
    keep();
    const observer = new ResizeObserver(keep);
    observer.observe(card);
    return () => {
      observer.disconnect();
      card.removeAttribute(STRIP_WIDTH_ATTR);
    };
  }, [cardRef, enabled]);
}

/** The building strip's width as it last showed beside `card` (the same editor's), or 0 when it never showed. */
export function buildingStripWidth(card: Element): number {
  const scope = card.closest('[data-canvas-root]') ?? document;
  const build = scope.querySelector<HTMLElement>(`[${STRIP_WIDTH_ATTR}]`);
  return build ? Number(build.getAttribute(STRIP_WIDTH_ATTR)) || 0 : 0;
}

/** How far left of its centred place the avatar strip stands (whole screen px), so a building strip `buildWidth` wide
 *  started at its left still ends by `rightBound` (the corner card's clearance), never past `leftBound` (the menu
 *  card's). 0 when it already does, or with no width known. */
export function roomForBuildingStrip({
  centredLeft,
  leftBound,
  rightBound,
  buildWidth,
}: {
  centredLeft: number;
  leftBound: number;
  rightBound: number;
  buildWidth: number;
}): number {
  if (buildWidth <= 0) return 0;
  const overrun = Math.ceil(centredLeft + buildWidth - rightBound);
  return Math.max(0, Math.min(overrun, Math.floor(centredLeft - leftBound)));
}

/** The avatar strip's card where it stands centred, its root's shift left out: the card's place in its root (which
 *  the shift moves with it) from where the root starts unshifted (its containing block's left, the root spanning it).
 *  So a shift on screen, one set but not yet drawn, or one still gliding never feeds the next (a measure that read the
 *  shifted card ran away and pushed the strip, its name tray with it, off the window's left). */
export function centredRect(card: HTMLElement): { left: number; width: number } {
  const rect = card.getBoundingClientRect();
  const root = card.closest<HTMLElement>('[data-avatar-palette]');
  const block = root?.offsetParent;
  if (!root || !block) return { left: rect.left, width: rect.width };
  const start = block.getBoundingClientRect().left + block.clientLeft;
  return { left: rect.left - root.getBoundingClientRect().left + start, width: rect.width };
}
