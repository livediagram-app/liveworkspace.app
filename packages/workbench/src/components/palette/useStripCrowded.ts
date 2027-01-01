'use client';

import { useLayoutEffect, useState, type RefObject } from 'react';
import { editorViewportOf, watchEditorViewport } from '../../lib/editor-viewport';
import { useStripCard } from './useStripCard';
import {
  cornerCardClear,
  stripRoomBesideMenu,
  CORNER_CARD_EVENT,
  stripShiftsLeft,
  stripSitsBetween,
  stripLeftClear,
} from '../canvas/menu-join';

// Whether the centred strip would run under the top-left menu card (docs/specs/007-editor/toolbar-layout.md "The
// category bar"): the strip as drawn is wider than the room centring leaves it, the editor's width less the menu
// card on both sides. The category bar drops its names to fit and can drop nothing more, so on a tablet (768px) its
// glyphs alone still ran 13px under the card, cutting the tab's name. Crowded, the strip sits at the right instead,
// clear of the card. Measured from the real sizes, as useBarLabels and useStripTileLimit are.

export function useStripCrowded(cardRef: RefObject<HTMLElement | null>, enabled: boolean): boolean {
  return useStripCrowding(cardRef, enabled).crowded;
}

/** A crowded strip's right padding, in its surface px: 12px from the editor's edge, or clear of the top-right corner
 *  card where there is one. */
export function crowdedPaddingRight(clearRight: number, scale: number): string | number {
  return clearRight > 0 ? clearRight / scale : '0.75rem';
}

/** How a strip lies in the gap between the menu box and the corner card: centred in it, or, wider than the gap, ended at
 *  its right, so what it lacks comes from the menu box (which steps down for it, useMenuCardFit) and never runs under
 *  the corner card or off the editor. */
export const stripGapAlign = (crowded: boolean): 'center' | 'flex-end' =>
  crowded ? 'flex-end' : 'center';

/** On a strip's card whose rail scrolls rather than folding when room runs short (an article's docked formatting). */
export const STRIP_RAIL_GIVES = 'data-strip-rail-gives';
// What such a rail keeps at the least, in the strip's own px: one 36px control and a sliver of the next, which says
// there is more to scroll to.
const RAIL_LEAST_PX = 44;

/** What a strip whose rail gives way takes with its rail whole (`natural`) and at the least (`least`), in screen px.
 *  Read off where its parts stand, not the card's width, so both read the same whether or not it is giving way, and a
 *  card squeezed under its own controls still tells their width. Null for any other strip. */
export function railGiveOf(card: HTMLElement): { natural: number; least: number } | null {
  if (!card.hasAttribute(STRIP_RAIL_GIVES)) return null;
  // Not a still copy of another strip laid over this one (livehuddle's Edit | Walk morph), which is inert.
  const parts = [...card.children].filter((el) => !el.hasAttribute('inert'));
  const rail = parts.find((el) => el.hasAttribute('data-strip-rail'));
  if (!rail) return null;
  const first = parts[0]!.getBoundingClientRect();
  const last = parts.at(-1)!.getBoundingClientRect();
  const box = card.getBoundingClientRect();
  const scale = card.offsetWidth > 0 ? box.width / card.offsetWidth : 1;
  const fixed =
    last.right - first.left - rail.getBoundingClientRect().width + 2 * (first.left - box.left);
  const content = rail.scrollWidth * scale;
  return { natural: fixed + content, least: fixed + Math.min(content, RAIL_LEAST_PX * scale) };
}

export type StripCrowding = {
  crowded: boolean;
  shifted: boolean;
  clear: number;
  clearRight: number;
  // The narrowest a strip whose rail gives way may be drawn, in screen px (railGiveOf); 0 for any other.
  least: number;
};
const UNCROWDED: StripCrowding = {
  crowded: false,
  shifted: false,
  clear: 0,
  clearRight: 0,
  least: 0,
};

/** The crowding, and where a crowded strip must start to clear the menu card: `clear` is the card's right edge
 *  plus the strip's gap, in screen px from the editor's left (0 with no card). A strip that can give way (an
 *  article's docked formatting, whose controls scroll) starts there rather than running under the card. */
export function useStripCrowding(
  cardRef: RefObject<HTMLElement | null>,
  enabled: boolean,
): StripCrowding {
  const [state, setState] = useState(UNCROWDED);
  const drawnCard = useStripCard(cardRef);
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!enabled || !card || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const drawn = card.getBoundingClientRect().width;
      if (drawn <= 0) return;
      const rail = railGiveOf(card);
      const width = rail?.natural ?? drawn;
      const least = Math.ceil(rail?.least ?? 0);
      const view = editorViewportOf(card);
      const menu = document.querySelector<HTMLElement>('[data-toolbar-menu]');
      // A strip that may shift left is crowded only when even the room beside the menu box is too small; short of
      // that it is `shifted`, standing at the left beside the box. Whether it centres goes by its width with its
      // names (useBarLabels keeps it on the card), so a window narrowing past the point it moved aside never brings
      // it back to the centre once its names drop.
      const shifts = stripShiftsLeft(card);
      const natural = shifts ? Number(card.dataset.stripNaturalWidth) || 0 : 0;
      const centred = Math.max(width, natural) <= stripRoomBesideMenu(view.width, view.left, menu);
      const crowded =
        shifts || stripSitsBetween(card)
          ? width > stripRoomBesideMenu(view.width, view.left, menu, true)
          : !centred;
      const shifted = shifts && !centred && !crowded;
      const clear = stripLeftClear(menu, view.left);
      // Where a crowded strip, set at the right, must end: short of the top-right corner card (EditorCornerActions).
      const clearRight = Math.ceil(cornerCardClear(view.width, view.left));
      setState((s) =>
        s.crowded === crowded &&
        s.shifted === shifted &&
        s.clear === clear &&
        s.clearRight === clearRight &&
        s.least === least
          ? s
          : { crowded, shifted, clear, clearRight, least },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    const menu = document.querySelector<HTMLElement>('[data-toolbar-menu]');
    if (menu) observer.observe(menu);
    // The top-right corner card (EditorCornerActions) bounds the strip too; it says when it mounts or resizes.
    window.addEventListener(CORNER_CARD_EVENT, measure);
    const stopWatching = watchEditorViewport(measure);
    return () => {
      observer.disconnect();
      stopWatching();
      window.removeEventListener(CORNER_CARD_EVENT, measure);
    };
  }, [cardRef, drawnCard, enabled]);
  return enabled ? state : UNCROWDED;
}
