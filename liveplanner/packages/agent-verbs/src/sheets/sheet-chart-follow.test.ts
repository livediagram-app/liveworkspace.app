// A sheet's charts kept with their cells, and the charts clear_charts takes (docs/specs/029-sheets/sheet-store.md
// "Shaping a sheet").
import { describe, expect, it } from 'vitest';
import {
  applyLayoutChange,
  emptyLayout,
  type GridRange,
  type LayoutChange,
  type SheetLayout,
} from '@liveplanner/sheets';
import { seeded } from '../testing/sheets';
import {
  anchorCell,
  anchorOnCell,
  chartsCleared,
  chartsAfter,
  type ChartStep,
  type SheetChartEl,
} from './sheet-chart-follow';
import type { SheetChartOut } from './sheet-charts';

const layout: SheetLayout = emptyLayout(seeded(3), 20, 10);
const { rows, cols } = layout;
const chart = (
  id: string,
  x: number,
  y: number,
  range?: [number, number, number, number],
): SheetChartEl => ({
  id,
  chartSource: {
    sheetId: 'sh',
    ...(range
      ? {
          range: {
            r1: rows[range[0]]!,
            c1: cols[range[1]]!,
            r2: rows[range[2]]!,
            c2: cols[range[3]]!,
          },
        }
      : {}),
  },
  sheetAnchor: { x, y },
});

// The charts one layout change leaves with a new anchor.
const changedBy = (
  charts: SheetChartEl[],
  before: SheetLayout,
  after: SheetLayout,
  sheetId = 'sh',
) => {
  const step: ChartStep = { did: 'layout', before, after, changes: [] };
  return chartsAfter(charts, sheetId, before, [step]).changed;
};

describe('a chart kept with its cell', () => {
  it('reads the cell under its anchor and its offset in it, past hidden lines, the last line past the end', () => {
    expect(anchorCell(layout, { x: 250, y: 30 })).toEqual({
      row: rows[1],
      col: cols[2],
      dx: 10,
      dy: 2,
    });
    const hidden = { ...layout, hiddenCols: [cols[0]!] };
    expect(anchorCell(hidden, { x: 10, y: 0 })).toMatchObject({ col: cols[1], dx: 10 });
    expect(anchorCell(layout, { x: 99999, y: 0 })).toMatchObject({
      col: cols[9],
      dx: 99999 - 9 * 120,
    });
    expect(anchorCell({ ...layout, cols: [] }, { x: 0, y: 0 })).toBeNull();
  });

  it('puts it back on its cell after columns are inserted or widened before it, and leaves one whose cell went', () => {
    const before = layout;
    const after: SheetLayout = { ...layout, cols: ['new', ...cols], colSize: { [cols[0]!]: 200 } };
    const charts = [chart('a', 250, 30), chart('b', 0, 0), chart('gone', 1100, 0), { id: 'free' }];
    const moved = changedBy(charts, before, after);
    expect(moved).toEqual([
      { id: 'a', sheetAnchor: { x: 120 + 200 + 120 + 10, y: 30 } },
      { id: 'b', sheetAnchor: { x: 120, y: 0 } },
      { id: 'gone', sheetAnchor: { x: 120 + 200 + 8 * 120 + 20, y: 0 } },
    ]);
    expect(changedBy(charts, before, before)).toEqual([]);
    expect(changedBy(charts, before, after, 'other')).toEqual([]);
    expect(
      anchorOnCell(
        { ...layout, cols: cols.slice(1) },
        { row: rows[0]!, col: cols[0]!, dx: 0, dy: 0 },
      ),
    ).toBeNull();
    // Unmoved cells keep a chart where it is.
    expect(
      changedBy([chart('c', 10, 10)], before, {
        ...layout,
        colSize: { [cols[5]!]: 300 },
      }),
    ).toEqual([]);
  });
});

describe('charts cleared', () => {
  it('are every chart of the sheet, or those reading a cell of a range', () => {
    const charts = [
      chart('a', 0, 0, [3, 0, 8, 2]),
      chart('b', 0, 0, [12, 4, 15, 5]),
      chart('c', 0, 0),
    ];
    expect(chartsCleared(charts, 'sh', layout, null)).toEqual(['a', 'b', 'c']);
    expect(chartsCleared(charts, 'sh', layout, { r1: 0, c1: 0, r2: 4, c2: 0 })).toEqual(['a']);
    expect(chartsCleared(charts, 'sh', layout, { r1: 16, c1: 0, r2: 19, c2: 9 })).toEqual([]);
    expect(chartsCleared(charts, 'other', layout, null)).toEqual([]);
  });
});

describe('a sheet’s charts through a call’s changes', () => {
  const step = (before: SheetLayout, change: LayoutChange): ChartStep & { did: 'layout' } => ({
    did: 'layout',
    before,
    after: applyLayoutChange(before, change),
    changes: [change],
  });
  const made = (r1: number, c1: number, r2: number, c2: number): SheetChartOut => ({
    type: 'pie',
    range: { r1: rows[r1]!, c1: cols[c1]!, r2: rows[r2]!, c2: cols[c2]! },
    anchor: { x: 0, y: 280 },
    width: 420,
    height: 280,
  });

  it('shrink to what a deletion at their edge leaves, and lose a picked column deleted', () => {
    const el = chart('a', 0, 0, [3, 0, 8, 2]);
    const picked = { ...el, chartSource: { ...el.chartSource!, cols: [cols[0]!, cols[2]!] } };
    const first = step(layout, { k: 'deleteRows', ids: [rows[3]!, rows[8]!] });
    const then = step(first.after, { k: 'deleteCols', ids: [cols[2]!] });
    expect(chartsAfter([picked], 'sh', layout, [first, then]).changed).toEqual([
      {
        id: 'a',
        chartSource: {
          sheetId: 'sh',
          range: { r1: rows[4], c1: cols[0], r2: rows[7], c2: cols[1] },
          cols: [cols[0]],
        },
      },
    ]);
  });

  it('keep a range’s link when the chart has no anchor of its own', () => {
    const { sheetAnchor: _anchor, ...el } = chart('a', 0, 0, [3, 0, 8, 2]);
    const cut = step(layout, { k: 'deleteRows', ids: [rows[8]!] });
    const range = { r1: rows[3], c1: cols[0], r2: rows[7], c2: cols[2] };
    expect(chartsAfter([el], 'sh', layout, [cut]).changed).toEqual([
      { id: 'a', chartSource: { sheetId: 'sh', range } },
    ]);
  });

  it('read the same rows on screen after a sort, and stay where they are', () => {
    const el = chart('a', 0, 0, [0, 0, 3, 1]);
    const sorted = step(layout, { k: 'orderRows', ids: [...rows].reverse() });
    expect(chartsAfter([el], 'sh', layout, [sorted]).changed).toEqual([
      {
        id: 'a',
        chartSource: {
          sheetId: 'sh',
          range: { r1: rows.at(-1), c1: cols[0], r2: rows.at(-4), c2: cols[1] },
        },
      },
    ]);
  });

  it('take the ones just made with them: moved on, cleared, or dropped with their cells', () => {
    const add: ChartStep = { did: 'add', charts: [made(3, 0, 8, 2)] };
    const insert = step(layout, { k: 'insertRows', ids: ['n1'], after: null });
    const { added } = chartsAfter([], 'sh', layout, [add, insert]);
    expect(added).toHaveLength(1);
    expect(added[0]!.anchor.y).toBeGreaterThan(280);
    const clear = (range: GridRange | null): ChartStep => ({ did: 'clear', range });
    const all = chartsAfter([chart('a', 0, 0)], 'sh', layout, [add, clear(null)]);
    expect(all).toMatchObject({ removed: ['a'], added: [] });
    const elsewhere = clear({ r1: 15, c1: 5, r2: 16, c2: 6 });
    expect(chartsAfter([], 'sh', layout, [add, elsewhere]).added).toHaveLength(1);
    const gone = step(layout, { k: 'deleteCols', ids: cols.slice(0, 3) });
    expect(chartsAfter([], 'sh', layout, [add, gone]).added).toEqual([]);
  });
});
