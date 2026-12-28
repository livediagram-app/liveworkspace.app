import { describe, expect, it } from 'vitest';
import { book } from '../testing/book';
import { cellKey } from '../sheet';
import type { SheetLayout } from '../sheet';
import { fitAxis } from '../fit-text';
import { renderFrameWindow, renderWindow, sheetContentSize } from './render';

// One Sheet element's window from a workbook the caller already holds (docs/specs/026-plan/plan-tabs.md "Export"):
// the grid area inside the static render's header (62 px) and row heads (46 px).
describe('renderFrameWindow', () => {
  it('is the window of the frame’s grid area', () => {
    const b = book({ A1: 'Title', B2: '7' });
    const s = b.sheets[0]!;
    const framed = renderFrameWindow(b.wb, { sheetId: s.id, width: 46 + 300, height: 62 + 120 });
    expect(framed).toEqual(renderWindow(b.wb, s.id, { width: 300, height: 120 }, 'en-GB'));
    expect(framed!.cells.map((c) => c.text)).toEqual(['Title', '7']);
  });

  it('is undefined for a sheet the workbook does not hold', () => {
    const b = book({ A1: 'x' });
    expect(renderFrameWindow(b.wb, { sheetId: 'gone', width: 400, height: 300 })).toBeUndefined();
  });
});

// docs/specs/029-sheets/sheet.md "Exports and images": an image draws what the grid shows.
describe('a window drawn as the grid draws it', () => {
  const shaped = (
    cells: Record<string, string>,
    extra: (l: SheetLayout) => Partial<SheetLayout>,
  ) => {
    const b = book(cells);
    const s = { ...b.sheets[0]!, layout: { ...b.sheets[0]!.layout } };
    Object.assign(s.layout, extra(s.layout));
    b.wb.updateSheet(s);
    return {
      wb: b.wb,
      s,
      draw: (width = 900) => renderWindow(b.wb, s.id, { width, height: 400 }, 'en-GB')!,
    };
  };

  it('spans a merge over the lines it shows, from the first of them', () => {
    const { draw } = shaped({ A1: 'Merged', D1: 'next' }, ({ rows: r, cols: c }) => ({
      merges: [{ r1: r[0]!, c1: c[0]!, r2: r[2]!, c2: c[2]! }],
      hiddenRows: [r[0]!],
      hiddenCols: [c[1]!],
      frozenRows: 2,
    }));
    const m = draw();
    expect(m.cells).toHaveLength(1);
    expect(m.cells[0]).toMatchObject({ text: 'Merged', r: 0, c: 0, rowSpan: 2, colSpan: 2 });
    expect(m.frozenRows).toBe(1);
  });

  it('leaves out the rows a filter hides, and their height', () => {
    const { wb, s, draw } = shaped(
      { A1: 'Kind', A2: 'x', A3: 'y', A4: 'x' },
      ({ rows: r, cols: c }) => ({
        filter: {
          r1: r[0]!,
          c1: c[0]!,
          r2: r[3]!,
          c2: c[0]!,
          conds: { [c[0]!]: { values: ['x'] } },
        },
      }),
    );
    expect(draw().rowLabels.slice(0, 4)).toEqual(['1', '2', '4', '5']);
    const all = sheetContentSize(s, wb.filled(s.id))!;
    const left = sheetContentSize(s, wb.filled(s.id), new Set([s.layout.rows[2]!]))!;
    expect(all.height - left.height).toBe(28);
  });

  it('runs text over empty cells only, wraps it, and never cuts a number short', () => {
    const long = 'A long line of text that needs the room of more than one column';
    const { draw } = shaped(
      { A1: long, C1: '5', A2: '123456789012345678', A3: long, A4: 'x' },
      ({ cols: c }) => ({ colSize: { [c[0]!]: 60 } }),
    );
    const by = new Map(draw().cells.map((x) => [`${x.r},${x.c}`, x]));
    expect(by.get('0,0')!.runs).toBe(2);
    expect(by.get('1,0')!.text).toMatch(/^(#+|[\d.]+E\+\d+)$/);
    const b = book({ A1: long });
    const s = b.sheets[0]!;
    const key = cellKey(s.layout.rows[0]!, s.layout.cols[0]!);
    s.cells.set(key, { ...s.cells.get(key)!, format: { wr: 'w' } });
    const wrapped = renderWindow(b.wb, s.id, { width: 400, height: 100 }, 'en-GB')!.cells[0]!;
    expect(wrapped.lines!.length).toBeGreaterThan(2);
    expect(wrapped.lines!.join(' ')).toBe(long);
    expect(wrapped.runs).toBeUndefined();
  });
});

describe('fitAxis', () => {
  it('fits each line to what it shows in one write, a value merged over several left out', () => {
    const b = book({
      A1: 'A title over the table, much wider than its column',
      A2: 'ab',
      B2: 'one\ntwo\nthree',
    });
    const s = b.sheets[0]!;
    const { rows, cols } = s.layout;
    b.wb.updateSheet({
      ...s,
      layout: { ...s.layout, merges: [{ r1: rows[0]!, c1: cols[0]!, r2: rows[0]!, c2: cols[2]! }] },
    });
    const sizes = (axis: 'r' | 'c', at: number[]) => {
      const w = fitAxis(b.wb, s.id, axis, at)!;
      return w.kind === 'layout'
        ? w.changes.map((c) => (c.k === 'size' ? [c.ids.length, c.px] : null))
        : null;
    };
    expect(sizes('c', [0, 1])).toEqual([
      [1, 30],
      [1, 53],
    ]);
    expect(sizes('r', [1])).toEqual([[1, 59]]);
    expect(fitAxis(b.wb, s.id, 'c', [])).toBeNull();
    expect(fitAxis(b.wb, 'gone', 'c', [0])).toBeNull();
  });
});

// docs/specs/029-sheets/sheet.md "Exports and images": the grid a sheet's cells fill, and one more row and column.
describe('sheetContentSize', () => {
  it('reaches the last cell with an input, a fill or a merge, and one row and column more', () => {
    const b = book({ A1: 'Title', C4: '7' });
    const s = b.sheets[0]!;
    expect(sheetContentSize(s)).toEqual({ width: 4 * 120, height: 5 * 28 });
    const { rows, cols } = s.layout;
    s.cells.set(cellKey(rows[9]!, cols[0]!), { format: { bg: '#ff0000' } });
    s.cells.set(cellKey(rows[1]!, cols[1]!), { format: { b: true } });
    const merged = {
      ...s,
      layout: {
        ...s.layout,
        colSize: { [cols[0]!]: 200 },
        hiddenRows: [rows[2]!],
        merges: [{ r1: rows[0]!, c1: cols[0]!, r2: rows[0]!, c2: cols[5]! }],
      },
    };
    expect(sheetContentSize(merged)).toEqual({ width: 200 + 6 * 120, height: 10 * 28 });
  });

  it('is null for a sheet with nothing in it, a lone bold cell included', () => {
    const b = book({});
    const s = b.sheets[0]!;
    s.cells.set(cellKey(s.layout.rows[0]!, s.layout.cols[0]!), { format: { b: true } });
    expect(sheetContentSize(s)).toBeNull();
  });
});
