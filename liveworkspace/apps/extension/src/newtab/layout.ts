// How the person arranged their new tab (extension.md "New tab"): the hero's backdrop, what the hero shows, and the
// widgets in the main and side columns, each shown or hidden. Kept in the browser's synced settings, so it follows
// the person to their other browsers. Pure: the page and Customise both go through these.
import type { HeroBackdropKind } from '@liveworkspace/explorer/hero-theme';
import type { AppName } from '../shared/apps';

/** The hero's backdrop: the new tab's own (liveworkspace as one place), or one of the Explorer's. */
export type Backdrop = 'workspace' | HeroBackdropKind;

export type WidgetId = 'recent' | 'live' | 'due' | 'inbox';

export type WidgetPlace = { id: WidgetId; side: boolean; on: boolean };

export type NewTabLayout = {
  backdrop: Backdrop;
  /** The greeting over the box. */
  greeting: boolean;
  /** What you can make, beside the box. */
  make: boolean;
  /** Every widget once, in order: the main column's are those with `side: false`, the side column's the rest. */
  widgets: WidgetPlace[];
};

export const WIDGET_NAMES: Record<WidgetId, string> = {
  recent: 'Recent',
  live: 'Live Now',
  due: 'Due Today',
  inbox: 'Inbox',
};

const WIDGET_IDS = Object.keys(WIDGET_NAMES) as WidgetId[];

export const DEFAULT_LAYOUT: NewTabLayout = {
  backdrop: 'workspace',
  greeting: true,
  make: true,
  widgets: [
    { id: 'recent', side: false, on: true },
    { id: 'live', side: true, on: true },
    { id: 'due', side: true, on: true },
    { id: 'inbox', side: true, on: true },
  ],
};

/** The backdrops Customise offers, in the order it shows them, each with the app whose colours it draws in. Workspace
 *  is the new tab's own, every app's colours at once; the dots are the Explorer's All Apps band, in the platform's own
 *  colours (livediagram's sky, as tailwind-config's). */
export const BACKDROPS: readonly { kind: Backdrop; name: string; app: AppName }[] = [
  { kind: 'workspace', name: 'Workspace', app: 'livediagram' },
  { kind: 'dots', name: 'Dots', app: 'livediagram' },
  { kind: 'blueprint', name: 'Blueprint', app: 'livediagram' },
  { kind: 'lanes', name: 'Board Lanes', app: 'liveplanner' },
  { kind: 'typesetter', name: 'Typesetter', app: 'livedocuments' },
  { kind: 'shapes', name: 'Shape Kit', app: 'livedesign' },
  { kind: 'huddle', name: 'Huddle', app: 'livehuddle' },
  { kind: 'tree', name: 'Tree', app: 'liveknowledge' },
  { kind: 'columns', name: 'Columns', app: 'livesites' },
  { kind: 'timeline', name: 'Timeline', app: 'livemanage' },
];

export const backdropApp = (kind: Backdrop): AppName =>
  BACKDROPS.find((b) => b.kind === kind)?.app ?? 'livediagram';

/** A stored layout read back safely: unknown backdrops and widgets dropped, a missing widget added in its default
 *  place, so a layout saved before a widget existed still shows it. */
export function normaliseLayout(raw: unknown): NewTabLayout {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<NewTabLayout>;
  const seen = new Set<WidgetId>();
  const widgets: WidgetPlace[] = [];
  for (const w of Array.isArray(r.widgets) ? r.widgets : []) {
    if (!w || !WIDGET_IDS.includes(w.id) || seen.has(w.id)) continue;
    seen.add(w.id);
    widgets.push({ id: w.id, side: Boolean(w.side), on: w.on !== false });
  }
  for (const w of DEFAULT_LAYOUT.widgets) if (!seen.has(w.id)) widgets.push({ ...w });
  return {
    backdrop: BACKDROPS.some((b) => b.kind === r.backdrop)
      ? (r.backdrop as Backdrop)
      : DEFAULT_LAYOUT.backdrop,
    greeting: r.greeting !== false,
    make: r.make !== false,
    widgets,
  };
}

/** The shown widgets of each column, in order. */
export function columns(layout: NewTabLayout): { main: WidgetId[]; side: WidgetId[] } {
  const on = layout.widgets.filter((w) => w.on);
  return {
    main: on.filter((w) => !w.side).map((w) => w.id),
    side: on.filter((w) => w.side).map((w) => w.id),
  };
}

/** Whether `id` can move `dir` within its column (past another widget of that column, shown or not). */
export function canMove(layout: NewTabLayout, id: WidgetId, dir: -1 | 1): boolean {
  const col = layout.widgets.filter(
    (w) => w.side === layout.widgets.find((x) => x.id === id)?.side,
  );
  const at = col.findIndex((w) => w.id === id);
  return at >= 0 && at + dir >= 0 && at + dir < col.length;
}

/** Moves `id` one place up (-1) or down (1) within its column. */
export function moveWidget(layout: NewTabLayout, id: WidgetId, dir: -1 | 1): NewTabLayout {
  if (!canMove(layout, id, dir)) return layout;
  const me = layout.widgets.find((w) => w.id === id)!;
  const col = layout.widgets.filter((w) => w.side === me.side);
  const other = col[col.indexOf(me) + dir]!;
  const widgets = layout.widgets.slice();
  const a = widgets.indexOf(me);
  const b = widgets.indexOf(other);
  widgets[a] = other;
  widgets[b] = me;
  return { ...layout, widgets };
}

/** Moves `id` to the other column, at its foot. */
export function switchColumn(layout: NewTabLayout, id: WidgetId): NewTabLayout {
  const me = layout.widgets.find((w) => w.id === id);
  if (!me) return layout;
  return {
    ...layout,
    widgets: [...layout.widgets.filter((w) => w !== me), { ...me, side: !me.side }],
  };
}

export function showWidget(layout: NewTabLayout, id: WidgetId, on: boolean): NewTabLayout {
  return { ...layout, widgets: layout.widgets.map((w) => (w.id === id ? { ...w, on } : w)) };
}

/** What a screen reader hears after a move. */
export function movedWords(layout: NewTabLayout, id: WidgetId): string {
  const me = layout.widgets.find((w) => w.id === id);
  const col = layout.widgets.filter((w) => w.side === me?.side);
  return `${WIDGET_NAMES[id]} moved to place ${col.findIndex((w) => w.id === id) + 1} of the ${me?.side ? 'side' : 'main'} column`;
}
