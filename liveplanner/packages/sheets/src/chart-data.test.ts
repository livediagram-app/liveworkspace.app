import { describe, expect, it } from 'vitest';
import { book } from './testing/book';
import { applySheetWrite, type SheetWrite } from './store';
import { chartLinkAfter, regionAround, sheetChartTable, CHART_SERIES_MAX } from './chart-data';
import { deleteAxis, sortFilter, sortSheet } from './commands-axis';

const ctx = { now: 1, by: { id: '', name: '', color: '#000000' } };

function setup(cells: Record<string, string>) {
  const b = book(cells, { rows: 10, cols: 26 });
  const link = (r1: number, c1: number, r2: number, c2: number) => {
    const { rows, cols } = b.sheets[0]!.layout;
    return {
      sheetId: b.sheets[0]!.id,
      range: { r1: rows[r1]!, c1: cols[c1]!, r2: rows[r2]!, c2: cols[c2]! },
    };
  };
  const apply = (w: SheetWrite) => {
    const r = applySheetWrite(b.sheets[0]!, w, ctx);
    b.sheets[0] = r.sheet;
    b.wb.updateSheet(r.sheet, w.kind === 'cells' ? r.touched : undefined);
  };
  return { b, link, apply };
}

describe('a chart from a range', () => {
  it('reads a header row, a label column and one series per other column', () => {
    const { b, link } = setup({
      A1: 'Month',
      B1: 'Sales',
      C1: 'Costs',
      A2: 'Jan',
      B2: '10',
      C2: '4',
      A3: 'Feb',
      B3: '=B2*2',
      C3: 'n/a',
    });
    expect(sheetChartTable(b.wb, link(0, 0, 2, 2), 'en-GB')).toEqual({
      categories: ['Jan', 'Feb'],
      series: [
        { name: 'Sales', values: [10, 20] },
        { name: 'Costs', values: [4, 0] },
      ],
    });
  });

  it('numbers the categories and names series by column without labels or a header', () => {
    const { b, link } = setup({ B1: '1', C1: '2', B2: '3', C2: '4' });
    expect(sheetChartTable(b.wb, link(0, 1, 1, 2), 'en-GB')).toEqual({
      categories: ['1', '2'],
      series: [
        { name: 'Column B', values: [1, 3] },
        { name: 'Column C', values: [2, 4] },
      ],
    });
  });

  it('leaves out the empty rows and columns at its end, as when a whole column is picked by its header', () => {
    const { b, link, apply } = setup({
      A1: 'Item',
      B1: 'Cost',
      A2: 'Rent',
      B2: '5',
      A4: 'Food',
      B4: '7',
      F9: 'x',
    });
    // A gap between filled rows stays.
    const read = {
      categories: ['Rent', '', 'Food'],
      series: [{ name: 'Cost', values: [5, 0, 7] }],
    };
    expect(sheetChartTable(b.wb, link(0, 0, 9, 1), 'en-GB')).toEqual(read);
    expect(sheetChartTable(b.wb, link(0, 0, 9, 4), 'en-GB')).toEqual(read);
    const { rows, cols } = b.sheets[0]!.layout;
    apply({ kind: 'cells', cells: [{ r: rows[4]!, c: cols[0]!, i: { s: 'Fuel' } }] });
    expect(sheetChartTable(b.wb, link(0, 0, 9, 1), 'en-GB')!.categories).toHaveLength(4);
    expect(sheetChartTable(b.wb, link(6, 7, 9, 8), 'en-GB')).toEqual({
      categories: [],
      series: [],
    });
  });

  // sheet.md "Charts": several ranges picked together read only their columns.
  it('reads only the columns a link names', () => {
    const { b, link } = setup({
      A1: 'Item',
      B1: 'Category',
      C1: 'Amount',
      A2: 'Rent',
      B2: 'Home',
      C2: '1200',
      A3: 'Food',
      B3: 'Home',
      C3: '320',
    });
    const { cols } = b.sheets[0]!.layout;
    expect(
      sheetChartTable(b.wb, { ...link(0, 0, 2, 2), cols: [cols[0]!, cols[2]!] }, 'en-GB'),
    ).toEqual({
      categories: ['Rent', 'Food'],
      series: [{ name: 'Amount', values: [1200, 320] }],
    });
  });

  it('leaves out hidden rows', () => {
    const { b, link, apply } = setup({ A1: 'a', B1: '1', A2: 'b', B2: '2' });
    const l = link(0, 0, 1, 1);
    const rows = b.sheets[0]!.layout.rows;
    apply({ kind: 'layout', changes: [{ k: 'hide', axis: 'r', ids: [rows[0]!], hidden: true }] });
    expect(sheetChartTable(b.wb, l, 'en-GB')!.categories).toEqual(['b']);
  });

  it('leaves out rows a filter hides', () => {
    const { b, link, apply } = setup({
      A1: 'Name',
      B1: 'Amount',
      A2: 'a',
      B2: '1',
      A3: 'b',
      B3: '2',
    });
    const l = link(0, 0, 2, 1);
    const { rows, cols } = b.sheets[0]!.layout;
    const filter = { r1: rows[0]!, c1: cols[0]!, r2: rows[2]!, c2: cols[1]!, conds: {} };
    apply({ kind: 'layout', changes: [{ k: 'filter', filter }] });
    expect(sheetChartTable(b.wb, l, 'en-GB')!.categories).toEqual(['a', 'b']);
    apply({
      kind: 'layout',
      changes: [
        { k: 'filter', filter: { ...filter, conds: { [cols[1]!]: { op: 'gt', a: '1' } } } },
      ],
    });
    expect(sheetChartTable(b.wb, l, 'en-GB')).toEqual({
      categories: ['b'],
      series: [{ name: 'Amount', values: [2] }],
    });
  });

  it('is null when the sheet or a corner is gone, and empty when every row is hidden', () => {
    const { b, link, apply } = setup({ A1: '1' });
    const l = link(0, 0, 0, 0);
    expect(sheetChartTable(b.wb, { ...l, sheetId: 'nope' }, 'en-GB')).toBeNull();
    expect(sheetChartTable(b.wb, { ...l, range: { ...l.range, r1: 'gone' } }, 'en-GB')).toBeNull();
    apply({ kind: 'layout', changes: [{ k: 'hide', axis: 'r', ids: [l.range.r1], hidden: true }] });
    expect(sheetChartTable(b.wb, l, 'en-GB')).toEqual({ categories: [], series: [] });
  });

  it('keeps at most the series limit', () => {
    const cells: Record<string, string> = {};
    for (let c = 0; c < 20; c++) cells[`${String.fromCharCode(65 + c)}1`] = String(c);
    const { b, link } = setup(cells);
    expect(sheetChartTable(b.wb, link(0, 0, 0, 19), 'en-GB')!.series).toHaveLength(
      CHART_SERIES_MAX,
    );
  });

  it('finds the block of data around a cell, stopping at an empty row or column', () => {
    const { b } = setup({
      B2: 'Month',
      C2: 'Sales',
      B3: 'Jan',
      C3: '1',
      B4: 'Feb',
      C4: '2',
      E2: 'apart',
      B6: 'below',
    });
    const id = b.sheets[0]!.id;
    expect(regionAround(b.wb, id, { r: 2, c: 2 })).toEqual({ r1: 1, c1: 1, r2: 3, c2: 2 });
    // An empty cell beside nothing stays itself.
    expect(regionAround(b.wb, id, { r: 8, c: 8 })).toEqual({ r1: 8, c1: 8, r2: 8, c2: 8 });
  });
});

// sheet.md "Charts", "Sort": a chart's range stays over the same rows on screen through a sort, and shrinks when
// rows or columns at its edge are deleted, as a formula's range does.
describe("a chart's range through sorts and deletions", () => {
  const table = {
    A1: 'Name',
    B1: 'Score',
    C1: 'Extra',
    A2: 'a',
    B2: '3',
    C2: '30',
    A3: 'b',
    B3: '1',
    C3: '10',
    A4: 'c',
    B4: '2',
    C4: '20',
  };
  // Apply a write to the sheet, and to the chart's link as the editor does alongside it.
  const follow = <L extends ReturnType<ReturnType<typeof setup>['link']> & { cols?: string[] }>(
    s: ReturnType<typeof setup>,
    l: L,
    w: unknown,
  ): L => {
    const write = w as SheetWrite;
    const before = s.b.sheets[0]!.layout;
    s.apply(write);
    return write.kind === 'layout' ? (chartLinkAfter(l, before, write.changes) ?? l) : l;
  };

  it('keeps every row after Sort Sheet under a frozen header, in their new order', () => {
    const s = setup(table);
    s.apply({ kind: 'layout', changes: [{ k: 'freeze', rows: 1 }] });
    const l = s.link(0, 0, 3, 1);
    const after = follow(s, l, sortSheet(s.b.wb, s.b.sheets[0]!.id, 1, false));
    expect(sheetChartTable(s.b.wb, after, 'en-GB')).toEqual({
      categories: ['a', 'c', 'b'],
      series: [{ name: 'Score', values: [3, 2, 1] }],
    });
    // Held by its corner ids alone, it lost the row that sorted last.
    expect(sheetChartTable(s.b.wb, l, 'en-GB')!.categories).toEqual(['a', 'c']);
  });

  it("keeps every row after a filter column's sort", () => {
    const s = setup(table);
    const id = s.b.sheets[0]!.id;
    const { rows, cols } = s.b.sheets[0]!.layout;
    s.apply({
      kind: 'layout',
      changes: [
        {
          k: 'filter',
          filter: { r1: rows[0]!, c1: cols[0]!, r2: rows[3]!, c2: cols[2]!, conds: {} },
        },
      ],
    });
    const after = follow(s, s.link(0, 0, 3, 1), sortFilter(s.b.wb, id, cols[1]!, true));
    expect(sheetChartTable(s.b.wb, after, 'en-GB')!.categories).toEqual(['b', 'c', 'a']);
  });

  it('shrinks when its last row or first column is deleted, and picked columns drop a deleted one', () => {
    const s = setup(table);
    const l = {
      ...s.link(0, 0, 3, 2),
      cols: [
        s.b.sheets[0]!.layout.cols[0]!,
        s.b.sheets[0]!.layout.cols[1]!,
        s.b.sheets[0]!.layout.cols[2]!,
      ],
    };
    const rowGone = follow(s, l, deleteAxis(s.b.sheets[0]!, 'r', 3, 3));
    expect(sheetChartTable(s.b.wb, rowGone, 'en-GB')!.categories).toEqual(['a', 'b']);
    const colGone = follow(s, rowGone, deleteAxis(s.b.sheets[0]!, 'c', 2, 2));
    expect(colGone.cols).toEqual(l.cols.slice(0, 2));
    expect(sheetChartTable(s.b.wb, colGone, 'en-GB')).toEqual({
      categories: ['a', 'b'],
      series: [{ name: 'Score', values: [3, 1] }],
    });
  });

  it('is left as it is by changes that do not move it', () => {
    const s = setup(table);
    const l = s.link(0, 0, 3, 1);
    const before = s.b.sheets[0]!.layout;
    expect(chartLinkAfter(l, before, [{ k: 'deleteRows', ids: [before.rows[8]!] }])).toBeNull();
    expect(chartLinkAfter(l, before, [{ k: 'freeze', rows: 1 }])).toBeNull();
    // A deletion of every row it covers leaves it (it then reads nothing).
    expect(
      chartLinkAfter(l, before, [{ k: 'deleteRows', ids: before.rows.slice(0, 4) }]),
    ).toBeNull();
  });
});
