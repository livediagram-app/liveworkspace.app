'use client';

import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { editorViewportOf, watchEditorViewport } from '../../lib/editor-viewport';
import {
  stripRoomBesideMenu,
  stripTakesGap,
  CORNER_CARD_EVENT,
  STRIP_NAMED_EVENT,
} from '../canvas/menu-join';
import { railGiveOf } from './useStripCrowded';
import { useStripCard } from './useStripCard';

// Whether the category bar names its categories (docs/specs/007-editor/toolbar-layout.md "The category bar"), from
// the strip's REAL sizes, as useStripTileLimit fits tiles: the centred strip may take the editor's width less the
// top-left menu card on both sides (that card's width varies: the mode switch, the tab's name). The strip is drawn
// named first and its width kept; while that width fits, the names show, and once it does not, glyphs alone do,
// until the window grows back past the width it needs. Measured before paint, so no frame shows the overflow.

export function useBarLabels(
  cardRef: RefObject<HTMLElement | null>,
  {
    enabled,
    categoriesKey,
    scale,
  }: {
    // Off on a phone, and where the strip is not a category bar.
    enabled: boolean;
    // The bar's category names: a change (another mode) measures the named width afresh.
    categoriesKey: string;
    scale: number;
  },
): boolean {
  const [labels, setLabels] = useState(true);
  // The strip's width with names, in screen px, for the categories and UI scale it was measured with.
  const named = useRef<{ key: string; width: number } | null>(null);

  const drawnCard = useStripCard(cardRef);
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!enabled || !card || typeof ResizeObserver === 'undefined') return;
    const key = `${categoriesKey}@${scale}`;
    const measure = () => {
      const drawn = card.getBoundingClientRect().width;
      if (drawn <= 0) return;
      // A strip whose rail is giving way is drawn no wider than its room: its names are judged by the whole of it.
      const width = railGiveOf(card)?.natural ?? drawn;
      if (labels) {
        named.current = { key, width };
        // The strip's width with its names, kept on the card: where it stands (useStripCrowding) goes by this, so
        // dropping the names to fit never brings a strip that moved aside back to the centre.
        if (card.dataset.stripNaturalWidth !== String(width)) {
          card.dataset.stripNaturalWidth = String(width);
          window.dispatchEvent(new Event(STRIP_NAMED_EVENT));
        }
      }
      // A strip mounted again (back from a phone's row) keeps the named width it measured before.
      else if (named.current?.key === key && !card.dataset.stripNaturalWidth) {
        card.dataset.stripNaturalWidth = String(named.current.width);
        window.dispatchEvent(new Event(STRIP_NAMED_EVENT));
      }
      // Another set of categories, or another scale: show the names once to measure them.
      if (named.current?.key !== key) {
        named.current = null;
        if (!labels) setLabels(true);
        return;
      }
      const view = editorViewportOf(card);
      const menu = document.querySelector<HTMLElement>('[data-toolbar-menu]');
      const fits =
        named.current.width <=
        stripRoomBesideMenu(view.width, view.left, menu, stripTakesGap(card));
      if (fits !== labels) setLabels(fits);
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
  }, [cardRef, drawnCard, enabled, categoriesKey, labels, scale]);

  return enabled && labels;
}
