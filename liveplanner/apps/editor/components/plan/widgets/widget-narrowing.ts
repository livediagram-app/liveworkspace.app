// What a widget takes with it, and what Undo puts back (docs/specs/026-plan/board-widgets.md "The board's filter",
// "The widget menu"). Taking a widget off the board clears the narrowing it set (the Filter its words and chips, Only
// Mine its mine, Card Types its type, Due Soon its window, Priorities its priority, People and Unassigned the person
// while neither is left); putting it back with Undo restores what was cleared, over the filter as it is by then. Pure.
import type { BoardWidgetId, QuickFilter } from '@liveplanner/items';

type QuickKey = keyof QuickFilter;

// Each narrowing, and the widgets any of which keeps it.
const KEPT_BY: ReadonlyArray<[readonly QuickKey[], readonly BoardWidgetId[]]> = [
  [['text', 'filters'], ['filter']],
  [['mine'], ['mine']],
  [['type'], ['types']],
  [['due'], ['due']],
  [['priority'], ['priorities']],
  [['person'], ['people', 'unassigned']],
];

// The quick filter `next` leaves: the same filter when no narrowing goes (`changed` false).
export function quickLeft(
  next: readonly BoardWidgetId[],
  quick: QuickFilter,
): { kept: QuickFilter; changed: boolean } {
  const kept: QuickFilter = { ...quick };
  for (const [keys, widgets] of KEPT_BY) {
    if (widgets.some((w) => next.includes(w))) continue;
    for (const k of keys) delete kept[k];
  }
  return { kept, changed: Object.keys(kept).length !== Object.keys(quick).length };
}

// `now` with what `before` held and `cleared` dropped put back: Undo of a removal.
export function quickRestored(
  now: QuickFilter,
  before: QuickFilter,
  cleared: QuickFilter,
): QuickFilter {
  let back: QuickFilter = { ...now };
  for (const k of Object.keys(before) as QuickKey[]) {
    if (!(k in cleared)) back = { ...back, [k]: before[k] };
  }
  return back;
}
