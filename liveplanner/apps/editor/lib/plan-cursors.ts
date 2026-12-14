// Peers' cursors on a Plan tab (docs/specs/026-plan/plan-mode.md "Collaboration"). A Dashboard carries them in the
// canvas's space, as ever. A Board or a Sheet covers the canvas with a page that scrolls, so its
// cursors ride in that page's content instead (lib/content-cursor.ts): a card or column and a point within it, else
// the content's own px, so they land on the same card or cell on every screen. Any other tab shows none.
import { tabKindOf, type Tab } from '@liveplanner/project';

/** Where a tab's cursors live: the canvas, a covering page's content, or nowhere. */
export type PlanCursorSpace = 'canvas' | 'content' | 'none';

export function planCursorSpace(tab: Tab | undefined): PlanCursorSpace {
  switch (tabKindOf(tab)) {
    case 'dashboard':
      return 'canvas';
    case 'board':
    case 'sheet':
      return 'content';
    default:
      return 'none';
  }
}

/** The canvas draws no cursors on this tab (a page covers it, or the tab shows none). No tab: the canvas's. */
export function planHidesCursors(tab: Tab | undefined): boolean {
  return !!tab && planCursorSpace(tab) !== 'canvas';
}
