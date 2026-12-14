// What fills a Dashboard's slots (docs/specs/026-plan/plan-tabs.md "Dashboard tab"): the items Add to Slot places, and
// the zone a slot carried by its grip lands in (dashboardMoveZone).

import {
  DASHBOARD_CARD_TYPES,
  FORM_METRICS,
  SHEET_METRICS,
  type FormMetricKind,
  type DashboardTabOf,
  type ShapeElement,
  type SheetMetricKind,
} from '@liveplanner/project';

export type DashboardItem =
  | { kind: 'view'; view: string }
  | { kind: 'board'; preset?: string | undefined }
  | { kind: 'sheet'; start?: string | undefined }
  | { kind: 'note' }
  // An Embed File (Work Tracker 1375): another app's file, live and read-only, its file chosen once placed.
  | { kind: 'embed' }
  // A card written on the page (palette-dashboard-tiles' Cards): a Title, Status, Checklist, Key Date or Links.
  | { kind: 'card'; card: DashboardCardKind }
  // A figure from a Sheet (Add to Slot's From a Sheet), its source chosen once placed.
  | { kind: 'sheet-metric'; metric: SheetMetricKind }
  // A figure from a form (Add to Slot's Form Metrics), the project's form chosen as it is placed.
  | { kind: 'form-metric'; metric: FormMetricKind }
  // A chart from a Sheet (Add to Slot's Sheet Chart): `chart` once chosen (SheetChartSource), the element it places.
  | { kind: 'sheet-chart'; chart?: ShapeElement | undefined }
  // An existing Board or Sheet tab, shown in a slot (the Tabs category).
  | { kind: 'tab'; tabId: string; of: DashboardTabOf };

// Where a drop lands: into a slot, a new row at a gap between rows (`index`, 0 above the first), or a new slot at a gap
// in a row (`index`, 0 at its left end). Null: a press, which takes the defaults (placeItem).
export type DashboardZone =
  | { kind: 'slot'; slotId: string }
  | { kind: 'row-gap'; index: number }
  | { kind: 'slot-gap'; rowId: string; index: number };

// A Tabs tile's choice, `board:<tabId>` or `sheet:<tabId>` (dashboardTabChoice).
function tabItemOf(rest: string): DashboardItem | null {
  const at = rest.indexOf(':');
  const of = rest.slice(0, at);
  const tabId = rest.slice(at + 1);
  return at > 0 && tabId && (of === 'board' || of === 'sheet') ? { kind: 'tab', tabId, of } : null;
}

// The cards a slot takes that are written on the page, and a Cards tile's choice (`card:<kind>`).
export const DASHBOARD_CARD_KINDS = ['title', ...DASHBOARD_CARD_TYPES] as const;
export type DashboardCardKind = (typeof DASHBOARD_CARD_KINDS)[number];
const isDashboardCardKind = (v: string): v is DashboardCardKind =>
  (DASHBOARD_CARD_KINDS as readonly string[]).includes(v);
export const dashboardCardChoice = (card: DashboardCardKind) => `card:${card}`;
export const sheetMetricChoice = (metric: SheetMetricKind) => `sheet:${metric}`;
export const SHEET_CHART_CHOICE = 'sheet:chart';
export const formMetricChoice = (metric: FormMetricKind) => `form:${metric}`;

export const dashboardTabChoice = (of: DashboardTabOf, tabId: string) => `tab:${of}:${tabId}`;
// The Embed File tile's choice (docs/specs/013-workspace/embeds.md "Embed File on a Dashboard").
export const EMBED_FILE_CHOICE = 'embed:file';

// The Dashboard item a palette tile of `kind` (with its `choice`) stands for, or null for anything a slot does not take.
export function dashboardItemOf(kind: string, choice?: string): DashboardItem | null {
  if (kind === 'plan-view' && choice?.startsWith('tab:')) return tabItemOf(choice.slice(4));
  if (kind === 'plan-view' && choice === SHEET_CHART_CHOICE) return { kind: 'sheet-chart' };
  if (kind === 'plan-view' && choice === EMBED_FILE_CHOICE) return { kind: 'embed' };
  if (kind === 'plan-view' && choice?.startsWith('sheet:')) {
    const metric = choice.slice(6);
    return (SHEET_METRICS as readonly string[]).includes(metric)
      ? { kind: 'sheet-metric', metric: metric as SheetMetricKind }
      : null;
  }
  if (kind === 'plan-view' && choice?.startsWith('form:')) {
    const metric = choice.slice(5);
    return (FORM_METRICS as readonly string[]).includes(metric)
      ? { kind: 'form-metric', metric: metric as FormMetricKind }
      : null;
  }
  if (kind === 'plan-view' && choice?.startsWith('card:')) {
    const card = choice.slice(5);
    return isDashboardCardKind(card) ? { kind: 'card', card } : null;
  }
  if (kind === 'plan-view') return choice ? { kind: 'view', view: choice } : null;
  if (kind === 'plan-board') return { kind: 'board', preset: choice };
  if (kind === 'plan-sheet') return { kind: 'sheet', start: choice };
  if (kind === 'sticky') return { kind: 'note' };
  return null;
}

type Box = { left: number; right: number; top: number; bottom: number };
export type DashboardGeometry = {
  rows: { id: string; box: Box; slots: { id: string; box: Box }[] }[];
};

// Whether the change a zone makes keeps everything looking good (keepsFit).
export type ZoneAllowed = (zone: DashboardZone) => boolean;

// The page's rows and slots as they are on screen.
export function readDashboardGeometry(root: ParentNode): DashboardGeometry {
  return {
    rows: [...root.querySelectorAll<HTMLElement>('[data-dashboard-row]')].map((row) => ({
      id: row.getAttribute('data-dashboard-row')!,
      box: row.getBoundingClientRect(),
      slots: [...row.querySelectorAll<HTMLElement>('[data-dashboard-slot]')].map((s) => ({
        id: s.getAttribute('data-dashboard-slot')!,
        box: s.getBoundingClientRect(),
      })),
    })),
  };
}

// How near a slot's side counts as its side (a gap) rather than the slot itself (a swap), and a row's top or bottom
// as the gap above or below it.
const MOVE_SIDE_PX = 72;
const MOVE_EDGE_PX = 24;

// Where the slot `fromId` being moved would go at (x, y): onto another slot's middle (a swap), into the gap at a
// slot's side or between two slots, or between rows (near a row's top or bottom, or off every row). Null over itself.
export function dashboardMoveZone(
  geo: DashboardGeometry,
  x: number,
  y: number,
  fromId: string,
  allow?: ZoneAllowed,
): DashboardZone | null {
  const z = moveZoneAt(geo, x, y, fromId);
  return z && allow && !allow(z) ? null : z;
}

function moveZoneAt(
  geo: DashboardGeometry,
  x: number,
  y: number,
  fromId: string,
): DashboardZone | null {
  const r = geo.rows.findIndex((row) => y >= row.box.top && y <= row.box.bottom);
  if (r < 0)
    return {
      kind: 'row-gap',
      index: geo.rows.filter((row) => (row.box.top + row.box.bottom) / 2 < y).length,
    };
  const row = geo.rows[r]!;
  if (y - row.box.top < MOVE_EDGE_PX) return { kind: 'row-gap', index: r };
  if (row.box.bottom - y < MOVE_EDGE_PX) return { kind: 'row-gap', index: r + 1 };
  for (const [i, s] of row.slots.entries()) {
    if (x < s.box.left || x > s.box.right) continue;
    const side = Math.min(MOVE_SIDE_PX, (s.box.right - s.box.left) * 0.2);
    if (x - s.box.left < side) return { kind: 'slot-gap', rowId: row.id, index: i };
    if (s.box.right - x < side) return { kind: 'slot-gap', rowId: row.id, index: i + 1 };
    return s.id === fromId ? null : { kind: 'slot', slotId: s.id };
  }
  // In a gap between two slots.
  return {
    kind: 'slot-gap',
    rowId: row.id,
    index: row.slots.filter((s) => (s.box.left + s.box.right) / 2 < x).length,
  };
}
