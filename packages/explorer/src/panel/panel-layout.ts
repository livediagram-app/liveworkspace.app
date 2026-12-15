// The editors' panel's widgets and where they sit (liveworkspace/docs/specs/004-index/one-explorer.md "The editors'
// panel: a mini dashboard", Work Tracker 1858): two columns, left (`main`) and right (`side`), under This <Kind>, which
// is always first and never in the layout. The set is the dashboards' own (Home's added kinds, Recent and Live Now) and
// the panel's This Item widgets. Pure, so the moves and the stored layout's cleaning are tested without a page; the
// moves themselves are Home's (home/dashboard.ts), which work on any two columns.

import {
  addedWidgetOf,
  HOME_ADDED_MAX,
  type HomeAddedKind,
  type HomeWidgetId,
} from '@liveworkspace/index-client';
import { sameLayout, type WidgetColumns } from '../explorer/home/dashboard';
import { widgetName } from '../explorer/home/widget-layout';

/** The panel's widgets about the open item. */
export const PANEL_ITEM_WIDGETS = ['comments-here', 'here-now'] as const;
export type PanelItemWidgetId = (typeof PANEL_ITEM_WIDGETS)[number];

/** Home's own widgets the panel offers too: Recent and Live Now. */
const PANEL_CORE = ['recent', 'live'] as const;

export type PanelWidgetId = HomeWidgetId | PanelItemWidgetId;
export type PanelColumns = WidgetColumns<PanelWidgetId>;

/** What the panel shows until the person arranges it (owner, 2026-12-15, design A). */
export const PANEL_COLUMNS_DEFAULT: Readonly<PanelColumns> = {
  main: ['waiting', 'comments-here'],
  side: ['due', 'live'],
};

/** How many widgets one column keeps, whatever is stored. */
export const PANEL_COLUMN_MAX = 16;

const isItemWidget = (id: string): id is PanelItemWidgetId =>
  (PANEL_ITEM_WIDGETS as readonly string[]).includes(id);

/** Whether `id` is a widget the panel can hold: its own, Recent or Live Now, or one of Home's added kinds. */
export function isPanelWidget(id: unknown): id is PanelWidgetId {
  if (typeof id !== 'string') return false;
  if (isItemWidget(id) || (PANEL_CORE as readonly string[]).includes(id)) return true;
  return addedWidgetOf(id) !== null;
}

/** A stored layout made whole: unknown ids, repeats and added widgets past their limit dropped, each column bounded.
 *  Anything that is not a layout is the default. */
export function normalisePanelColumns(value: unknown): PanelColumns {
  if (!value || typeof value !== 'object') return copyDefault();
  const raw = value as { main?: unknown; side?: unknown };
  if (!Array.isArray(raw.main) || !Array.isArray(raw.side)) return copyDefault();
  const seen = new Set<string>();
  const counts = new Map<HomeAddedKind, number>();
  const take = (list: unknown[]): PanelWidgetId[] => {
    const out: PanelWidgetId[] = [];
    for (const id of list) {
      if (out.length >= PANEL_COLUMN_MAX) break;
      if (!isPanelWidget(id) || seen.has(id)) continue;
      const added = addedWidgetOf(id);
      if (added) {
        const n = counts.get(added.kind) ?? 0;
        if (n >= HOME_ADDED_MAX[added.kind]) continue;
        counts.set(added.kind, n + 1);
      }
      seen.add(id);
      out.push(id);
    }
    return out;
  };
  return { main: take(raw.main), side: take(raw.side) };
}

const copyDefault = (): PanelColumns => ({
  main: [...PANEL_COLUMNS_DEFAULT.main],
  side: [...PANEL_COLUMNS_DEFAULT.side],
});

export const isDefaultPanel = (columns: PanelColumns) => sameLayout(columns, PANEL_COLUMNS_DEFAULT);

const ITEM_NAMES: Record<PanelItemWidgetId, string> = {
  'comments-here': 'Comments Here',
  'here-now': 'Here Now',
};

/** A widget's name as its bar, its buttons and what is announced say it. */
export function panelWidgetName(
  id: PanelWidgetId,
  folderName?: (id: string) => string | null,
): string {
  return isItemWidget(id) ? ITEM_NAMES[id] : widgetName(id, folderName);
}

/** What the panel can show: the Inbox-based widgets where the app has an Inbox, My Cards signed in there too, Ask
 *  Knowledge where the panel reaches liveknowledge. */
export type PanelCan = { inbox: boolean; cards: boolean; knowledge: boolean };

const FROM_INBOX = new Set<string>(['comments-here', 'waiting', 'due', 'forms', 'automations']);

export function panelWidgetShown(id: PanelWidgetId, can: PanelCan): boolean {
  if (FROM_INBOX.has(id)) return can.inbox;
  const added = addedWidgetOf(id);
  if (added?.kind === 'cards') return can.cards;
  if (added?.kind === 'knowledge') return can.knowledge;
  return true;
}

/** The panel's own widgets Add Widget offers beside Home's kinds, This Item's first. */
export const PANEL_OFFERS: readonly { id: PanelItemWidgetId | 'recent' | 'live'; line: string }[] =
  [
    {
      id: 'comments-here',
      line: 'Open threads and actions on the item you are in, newest first.',
    },
    {
      id: 'here-now',
      line: 'Who is in its call, and who else edited it in the past hour.',
    },
    { id: 'recent', line: 'What you opened last.' },
    { id: 'live', line: 'What is being worked on right now, and who by.' },
  ];

/** The layout with the widgets the panel can't show here put back where the saved one had them, so arranging in an
 *  app without an Inbox never loses them (Home's withHidden, for the panel's set). */
export function withHiddenPanel(
  next: PanelColumns,
  saved: PanelColumns,
  can: PanelCan,
): PanelColumns {
  const out: PanelColumns = { main: [...next.main], side: [...next.side] };
  for (const column of ['main', 'side'] as const)
    saved[column].forEach((w, index) => {
      if (panelWidgetShown(w, can) || out.main.includes(w) || out.side.includes(w)) return;
      out[column].splice(Math.min(index, out[column].length), 0, w);
    });
  return out;
}
