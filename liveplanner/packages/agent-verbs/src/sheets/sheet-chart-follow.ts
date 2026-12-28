// A sheet's charts kept with their cells through an agent's change (docs/specs/029-sheets/sheet-store.md "Shaping a
// sheet"): a chart sits at a px anchor from A1's corner, so a column an agent inserts, resizes or deletes before it
// would leave it over other cells. Each chart is read as the cell under its anchor and its offset in that cell, and
// put back on that cell after the change; a chart whose cell went keeps its place. The range it reads follows a sort and
// a deletion at its edge as the editor's does (chartLinkAfter). And the charts `clear_charts` takes: every one of the
// sheet's, or those reading cells of a range. A call's changes are gone through in order, the charts it adds on the way
// with them. Pure.
import {
  chartLinkAfter,
  colWidth,
  posRangeOf,
  rowHeight,
  type GridRange,
  type IdRange,
  type LayoutChange,
  type SheetLayout,
} from '@liveplanner/sheets';
import { anchorAt, type SheetChartOut } from './sheet-charts';

// A chart element as it sits on the tab.
export type SheetChartEl = {
  id: string;
  chartSource?: { sheetId?: string; range?: IdRange; cols?: string[] };
  sheetAnchor?: { x: number; y: number };
};

// The cell under an anchor: its row and column ids, and how far into the cell the anchor sits.
type AnchorCell = { row: string; col: string; dx: number; dy: number };

// The line (row or column) a px offset falls in along an axis, and the offset into it; past the last, the last.
function lineAt(
  ids: readonly string[],
  hidden: ReadonlySet<string>,
  size: (id: string) => number,
  px: number,
): { id: string; into: number } | null {
  let start = 0;
  let last: { id: string; into: number } | null = null;
  for (const id of ids) {
    if (hidden.has(id)) continue;
    const s = size(id);
    if (px < start + s) return { id, into: px - start };
    last = { id, into: px - start };
    start += s;
  }
  return last;
}

export function anchorCell(
  layout: SheetLayout,
  anchor: { x: number; y: number },
): AnchorCell | null {
  const col = lineAt(
    layout.cols,
    new Set(layout.hiddenCols ?? []),
    (id) => colWidth(layout, id),
    anchor.x,
  );
  const row = lineAt(
    layout.rows,
    new Set(layout.hiddenRows ?? []),
    (id) => rowHeight(layout, id),
    anchor.y,
  );
  return col && row ? { row: row.id, col: col.id, dx: col.into, dy: row.into } : null;
}

// Where a chart on `cell` sits in `layout`, or null when its row or column is gone.
export function anchorOnCell(
  layout: SheetLayout,
  cell: AnchorCell,
): { x: number; y: number } | null {
  const r = layout.rows.indexOf(cell.row);
  const c = layout.cols.indexOf(cell.col);
  if (r < 0 || c < 0) return null;
  const at = anchorAt(layout, [r, c]);
  return { x: Math.round(at.x + cell.dx), y: Math.round(at.y + cell.dy) };
}

// What a call did that its sheet's charts answer to, in order: a change to the layout, charts made, charts cleared
// (those reading a range, or every one where it is null).
export type ChartStep =
  | { did: 'layout'; before: SheetLayout; after: SheetLayout; changes: readonly LayoutChange[] }
  | { did: 'add'; charts: readonly SheetChartOut[] }
  | { did: 'clear'; range: GridRange | null };

type Anchor = { x: number; y: number };
type Link = { range: IdRange; cols?: string[] };

const reordered = (changes: readonly LayoutChange[]) =>
  changes.some((c) => c.k === 'orderRows' || c.k === 'orderCols');

// A chart's anchor after a layout change: on its cell still, or where it was when the change took the cell, or sorted
// the rows under it (a sort leaves a chart where it is on screen).
function anchorAfter(anchor: Anchor, step: Extract<ChartStep, { did: 'layout' }>): Anchor {
  if (reordered(step.changes)) return anchor;
  // A sheet keeps a row and a column, so an anchor is always over a cell.
  return anchorOnCell(step.after, anchorCell(step.before, anchor)!) ?? anchor;
}

const linkAfter = <L extends Link>(link: L, step: Extract<ChartStep, { did: 'layout' }>): L =>
  chartLinkAfter(link, step.before, step.changes) ?? link;

const sameAnchor = (a: Anchor, b: Anchor) => a.x === b.x && a.y === b.y;

export type ChartsAfter = {
  // The tab's charts to take off.
  removed: string[];
  // Those that stay with a new anchor, a new range, or both.
  changed: {
    id: string;
    sheetAnchor?: Anchor;
    chartSource?: Link;
  }[];
  // The charts made that are still to place.
  added: SheetChartOut[];
};

/** The tab's charts of a sheet, and those the call makes, taken through the call's steps from `layout`. */
export function chartsAfter(
  elements: readonly SheetChartEl[],
  sheetId: string,
  layout: SheetLayout,
  steps: readonly ChartStep[],
): ChartsAfter {
  let now = layout;
  let live = elements.filter((el) => el.chartSource?.sheetId === sheetId);
  let added: SheetChartOut[] = [];
  const removed: string[] = [];
  for (const step of steps) {
    if (step.did === 'add') added = [...added, ...step.charts];
    else if (step.did === 'clear') {
      const gone = new Set(chartsCleared(live, sheetId, now, step.range));
      removed.push(...gone);
      live = live.filter((el) => !gone.has(el.id));
      added = added.filter((c) => !readsAny(now, c.range, step.range));
    } else {
      live = live.map((el) => ({
        ...el,
        ...(el.sheetAnchor ? { sheetAnchor: anchorAfter(el.sheetAnchor, step) } : {}),
        chartSource: el.chartSource!.range
          ? linkAfter(el.chartSource as Link, step)
          : el.chartSource!,
      }));
      added = added.map((c) => ({ ...linkAfter(c, step), anchor: anchorAfter(c.anchor, step) }));
      now = step.after;
    }
  }
  const was = new Map(elements.map((el) => [el.id, el]));
  const changed = live.flatMap((el) => {
    const old = was.get(el.id)!;
    const moved = el.sheetAnchor && !sameAnchor(el.sheetAnchor, old.sheetAnchor!);
    const relinked = el.chartSource !== old.chartSource;
    if (!moved && !relinked) return [];
    return [
      {
        id: el.id,
        ...(moved ? { sheetAnchor: el.sheetAnchor! } : {}),
        ...(relinked ? { chartSource: el.chartSource as Link } : {}),
      },
    ];
  });
  // A chart whose whole range the call then deleted has nothing to read.
  return { removed, changed, added: added.filter((c) => posRangeOf(now, c.range)) };
}

// Whether a chart's range holds a cell of `range` (any chart's does where it is null).
function readsAny(
  layout: SheetLayout,
  link: IdRange | undefined,
  range: GridRange | null,
): boolean {
  if (!range) return true;
  const p = link ? posRangeOf(layout, link) : null;
  return !!p && p.r1 <= range.r2 && range.r1 <= p.r2 && p.c1 <= range.c2 && range.c1 <= p.c2;
}

// The ids of the sheet's charts that read any cell of `range` (every chart of the sheet when null).
export function chartsCleared(
  elements: readonly SheetChartEl[],
  sheetId: string,
  layout: SheetLayout,
  range: GridRange | null,
): string[] {
  return elements
    .filter((el) => el.chartSource?.sheetId === sheetId)
    .filter((el) => readsAny(layout, el.chartSource!.range, range))
    .map((el) => el.id);
}
