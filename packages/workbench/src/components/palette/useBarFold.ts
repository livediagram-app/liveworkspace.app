'use client';

import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { editorViewportOf, watchEditorViewport } from '../../lib/editor-viewport';
import { useStripCard } from './useStripCard';
import {
  menuNameRoom,
  stripRoomBesideMenu,
  stripTakesGap,
  CORNER_CARD_EVENT,
} from '../canvas/menu-join';

// How many of the category bar's categories the strip shows, the rest behind its More button
// (docs/specs/007-editor/toolbar-layout.md "The strip's room"). The bar drops its names first (useBarLabels); a
// strip still wider than its room (a narrow window beside Pages mode's docked Contents, whose sidebar takes the
// strip's left) then shows its first categories alone and folds the rest into More, rather than running under the
// menu box. Measured from the strip's REAL sizes, as useBarLabels and useStripTileLimit are: the whole bar is drawn
// once, glyphs alone, and where each button ends is kept; how many fit then follows from the room alone, so folding
// never changes what it was measured from. With every category folded and the strip still too wide (the narrowest pane
// of a split), the quick tools ahead of them fold into More the same way, from the same one measure (quickFold).

/** The strip as measured with every category shown: where each category button ends, from the card's left, and the
 *  card past the last one (Search, its divider, the padding), in screen px. */
export type BarMeasure = { ends: readonly number[]; trailing: number; button: number };

/** The quick tools ahead of the categories (livediagram's Quick Pick), from the same whole strip: where each ends, and
 *  where the first category's button starts, which is where More stands once every category is folded. */
export type QuickMeasure = { ends: readonly number[]; barStart: number };

/** How many quick tools show in `room` px once every category is folded: all of them (null) while they fit with More
 *  and what trails it, else as many, from the first, as do. */
export function quickFold(
  quick: QuickMeasure,
  { trailing, button }: Pick<BarMeasure, 'trailing' | 'button'>,
  room: number,
): number | null {
  const count = quick.ends.length;
  const after = button + trailing;
  if (count === 0 || quick.barStart + after <= room) return null;
  // The space between the last tool and the bar stays after whichever tool is last.
  const gap = quick.barStart - quick.ends[count - 1]!;
  let shown = count - 1;
  while (shown > 0 && quick.ends[shown - 1]! + gap + after > room) shown -= 1;
  return shown;
}

/** What the strip shows: how many categories and how many quick tools (null: all). */
export type BarFolds = { shown: number | null; quick: number | null };
const WHOLE: BarFolds = { shown: null, quick: null };

/** How many categories show in `room` px: every one while the whole strip fits, else as many as fit with More (a
 *  button as wide as a category's) after them. Null shows every category. */
export function barFold({ ends, trailing, button }: BarMeasure, room: number): number | null {
  const count = ends.length;
  if (count === 0 || ends[count - 1]! + trailing <= room) return null;
  let shown = count - 1;
  while (shown > 0 && ends[shown - 1]! + button + trailing > room) shown -= 1;
  return shown;
}

type FoldOptions = {
  // Off on a phone (its bar swipes), while the bar names its categories (they fit), and where the strip is not a
  // category bar.
  enabled: boolean;
  // The bar's categories, and how many quick tools lead them: another set (another mode) is measured afresh.
  categoriesKey: string;
  scale: number;
};

/** The categories the strip shows (null: all of them), for a bar with no quick tools. */
export function useBarFold(
  cardRef: RefObject<HTMLElement | null>,
  options: FoldOptions,
): number | null {
  return useBarFolds(cardRef, options).shown;
}

/** What the strip shows. `cardRef` is the strip's card; its category buttons carry `data-category-bar-button`, More
 *  `data-category-bar-more`, its quick tools `data-category-bar-quick`. */
export function useBarFolds(
  cardRef: RefObject<HTMLElement | null>,
  { enabled, categoriesKey, scale }: FoldOptions,
): BarFolds {
  const [folds, setFolds] = useState<BarFolds>(WHOLE);
  // The whole bar's measure, for the categories and UI scale it was taken with.
  const whole = useRef<{ key: string; measure: BarMeasure; quick: QuickMeasure } | null>(null);

  const drawnCard = useStripCard(cardRef);
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!enabled || !card || typeof ResizeObserver === 'undefined') return;
    const key = `${categoriesKey}@${scale}`;
    const measure = () => {
      const box = card.getBoundingClientRect();
      if (box.width <= 0) return;
      if (folds.shown === null) {
        const buttons = [
          ...card.querySelectorAll<HTMLElement>(
            '[data-category-bar-button]:not([data-category-bar-more])',
          ),
        ];
        const last = buttons.at(-1);
        if (!last) return;
        const rects = buttons.map((b) => b.getBoundingClientRect());
        whole.current = {
          key,
          measure: {
            ends: rects.map((r) => r.right - box.left),
            trailing: box.right - last.getBoundingClientRect().right,
            button: Math.min(...rects.map((r) => r.width)),
          },
          quick: {
            ends: [...card.querySelectorAll('[data-category-bar-quick]')].map(
              (el) => el.getBoundingClientRect().right - box.left,
            ),
            barStart: rects[0]!.left - box.left,
          },
        };
      } else if (whole.current?.key !== key) {
        // Measured with other categories or at another scale: show them all once to measure them.
        whole.current = null;
        setFolds(WHOLE);
        return;
      }
      if (!whole.current) return;
      const view = editorViewportOf(card);
      const menu = document.querySelector<HTMLElement>('[data-toolbar-menu]');
      const room = stripRoomBesideMenu(view.width, view.left, menu, stripTakesGap(card));
      const shown = barFold(whole.current.measure, room);
      // The quick tools only once no category is left, and only past what the menu box gives up for them: its mode
      // switch's name goes first (menuNameRoom).
      const quick =
        shown === 0
          ? quickFold(whole.current.quick, whole.current.measure, room + menuNameRoom(menu))
          : null;
      if (shown !== folds.shown || quick !== folds.quick) setFolds({ shown, quick });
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
  }, [cardRef, drawnCard, enabled, categoriesKey, scale, folds]);

  return enabled ? folds : WHOLE;
}
