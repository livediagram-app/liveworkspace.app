// What Home's and every dashboard's widgets are called, and where a dragged one lands (one-explorer.md "Edit layout"):
// apart from HomeDashboard.tsx so the editors' panel (panel/PanelDashboard.tsx) takes them without Home's code.

import { addedWidgetOf, type HomeWidgetId } from '@liveworkspace/index-client';
import { layoutRect, type DragPoint } from './motion';

export const WIDGET_NAMES = {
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

/** Where a widget dragged to `point` lands: the column under it (or nearest), before the first widget whose middle is
 *  below the pointer. */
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
  const widgets = [...best.querySelectorAll<HTMLElement>(':scope > [data-widget]')].filter(
    (w) => w.dataset.dragging === undefined,
  );
  let index = widgets.length;
  for (let i = 0; i < widgets.length; i += 1) {
    const r = layoutRect(widgets[i]!);
    if (point.y < r.top + r.height / 2) {
      index = i;
      break;
    }
  }
  return { column: best.dataset.homeColumn as 'main' | 'side', index };
}
