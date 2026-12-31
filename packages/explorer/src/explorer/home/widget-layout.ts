// What Home's and every dashboard's widgets are called, and where a dragged one lands (one-explorer.md "Edit layout"):
// apart from HomeDashboard.tsx so the editors' panel (panel/PanelDashboard.tsx) takes them without Home's code.

import { addedWidgetOf, type HomeLayout, type HomeWidgetId } from '@liveworkspace/index-client';
import { moveWidget, placeOf } from './dashboard';
import { layoutRect, type DragPoint } from './motion';

export const WIDGET_NAMES = {
  continue: 'Continue',
  pinned: 'Pinned',
  recent: 'Recent',
  inbox: 'Inbox',
  live: 'Live Now',
  used: 'Most Used',
  cards: 'My Cards',
  folder: 'Folder',
  knowledge: 'Ask Knowledge',
  changed: 'Recently Changed',
  links: 'Shared by Link',
  trash: 'Trash',
  activity: 'Activity',
  waiting: 'Waiting on Me',
  due: 'Due Soon',
  calls: 'Calls',
  forms: 'Form Responses',
  automations: 'Automations',
} as const;

/** A widget's name as its buttons and announcements say it: a folder's by its folder's name. */
export function widgetName(id: HomeWidgetId, folderName?: (id: string) => string | null): string {
  const added = addedWidgetOf(id);
  if (!added) return WIDGET_NAMES[id as keyof typeof WIDGET_NAMES] ?? id;
  if (added.kind === 'folder' && added.target)
    return folderName?.(added.target) ?? WIDGET_NAMES.folder;
  return WIDGET_NAMES[added.kind];
}

/** What this page can show. */
export type WidgetCan = { inbox: boolean; cards: boolean; knowledge: boolean };

/** Whether this page can show a widget: the Inbox and My Cards where the Explorer reads the Inbox (My Cards signed in
 *  only), Ask Knowledge where it reaches liveknowledge's api. */
export function widgetShown(id: HomeWidgetId, can: WidgetCan): boolean {
  if (id === 'inbox') return can.inbox;
  const kind = addedWidgetOf(id)?.kind;
  // The rest, a folder's and a space Dashboard's across every space among them, wherever Home is.
  return kind === 'cards' || kind === 'knowledge' ? can[kind] : true;
}

/** A layout edited without the widgets this page can't show (the Inbox in an app without one, My Cards for a guest)
 *  keeps each where the saved layout had it. */
export function withHidden(next: HomeLayout, saved: HomeLayout, can: WidgetCan): HomeLayout {
  let out = next;
  for (const column of ['main', 'side'] as const)
    saved[column].forEach((w, index) => {
      if (!widgetShown(w, can) && !placeOf(out, w)) out = moveWidget(out, w, column, index);
    });
  return out;
}

const widgetsIn = (column: HTMLElement) =>
  [...column.querySelectorAll<HTMLElement>(':scope > [data-widget]')].filter(
    (w) => w.dataset.dragging === undefined,
  );

/** Where a widget dragged to `point` lands: the column under it (or nearest), before the first widget whose middle is
 *  below the pointer. Continue's and Pinned's row over the columns is each column's first stretch, so a column may
 *  come in two pieces: the places in the piece before count too. */
export function dropPlace(
  grid: HTMLElement | null,
  point: DragPoint,
): { column: 'main' | 'side'; index: number } | null {
  if (!grid) return null;
  const columns = [...grid.querySelectorAll<HTMLElement>('[data-home-column]')];
  let best: HTMLElement | null = null;
  let bestD = Infinity;
  for (const c of columns) {
    const r = layoutRect(c);
    const dx = point.x < r.left ? r.left - point.x : point.x > r.right ? point.x - r.right : 0;
    const dy = point.y < r.top ? r.top - point.y : point.y > r.bottom ? point.y - r.bottom : 0;
    const d = Math.hypot(dx, dy);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  if (!best) return null;
  const widgets = widgetsIn(best);
  let index = widgets.length;
  for (let i = 0; i < widgets.length; i += 1) {
    const r = layoutRect(widgets[i]!);
    if (point.y < r.top + r.height / 2) {
      index = i;
      break;
    }
  }
  const name = best.dataset.homeColumn as 'main' | 'side';
  for (const c of columns) {
    if (c === best) break;
    if (c.dataset.homeColumn === name) index += widgetsIn(c).length;
  }
  return { column: name, index };
}
