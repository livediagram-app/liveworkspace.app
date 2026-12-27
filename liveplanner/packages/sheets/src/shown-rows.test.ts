// What acts on a selection passes over the rows a filter leaves out (docs/specs/029-sheets/sheet.md "Filter"): a cell
// nobody can see is never cleared, formatted, filled, pasted over or deleted.
import { describe, expect, it } from 'vitest';
import { book } from './testing/book';
import {
  borderRange,
  clearRanges,
  fillFromEdge,
  fillRange,
  formatRanges,
  typeIntoRanges,
} from './commands';
import { deleteAxis, hideAxis } from './commands-axis';
import { clipFromRange } from './clipboard';
import { cutLandsUnseen, pasteClip, pasteExternal } from './commands-paste';
import { shiftCells } from './commands-shift';
import { applySheetWrite, type SheetWrite } from './store';
import { cellKey } from './sheet';
import { shownRanges, shownRowsFrom } from './shown-rows';

const ctx = { now: 1, by: { id: '', name: '', color: '#000000' } };
const g = (r1: number, c1: number, r2 = r1, c2 = c1) => ({ r1, c1, r2, c2 });

// Column A holds 1 to 6; the filter leaves out rows 2 and 4 (holding 2 and 4).
function filtered(cells: Record<string, string> = {}) {
  const b = book({ A1: '1', A2: '2', A3: '3', A4: '4', A5: '5', A6: '6', ...cells });
  const s = b.sheets[0]!;
  const out = new Set([s.layout.rows[1]!, s.layout.rows[3]!]);
  const run = (w: SheetWrite | null) => {
    const r = applySheetWrite(b.sheets[0]!, w!, ctx);
    b.sheets[0] = r.sheet;
    b.wb.updateSheet(r.sheet);
  };
  const col = (c = 'A', n = 6) => Array.from({ length: n }, (_, i) => b.v(`${c}${i + 1}`));
  const format = (r: number, c = 0) =>
    b.sheets[0]!.cells.get(cellKey(s.layout.rows[r]!, s.layout.cols[c]!))?.format;
  return { b, s, out, run, col, format };
}

describe('a selection across rows a filter leaves out', () => {
  it('is the runs of rows it shows', () => {
    const { s, out } = filtered();
    expect(shownRanges(s.layout, [g(0, 0, 5)], out)).toEqual([g(0, 0), g(2, 0), g(4, 0, 5)]);
    expect(shownRanges(s.layout, [g(0, 0, 5)], new Set())).toEqual([g(0, 0, 5)]);
    expect(shownRowsFrom(s.layout, 28, 4, out)).toEqual([28, 29, 30, 31]);
  });
  it('clears and formats only what it shows', () => {
    const { s, out, run, col, format, b } = filtered();
    run(formatRanges(b.wb, s.id, [g(0, 0, 4)], { b: true }, out));
    expect([0, 1, 2, 3, 4].map((r) => format(r)?.b)).toEqual([
      true,
      undefined,
      true,
      undefined,
      true,
    ]);
    run(clearRanges(b.sheets[0]!, [g(0, 0, 4)], 'all', out));
    expect(col()).toEqual([null, 2, null, 4, null, 6]);
    run(borderRange(b.wb, s.id, g(1, 0, 3), 'outer', { s: 'thin', c: '#000000' } as never, out));
    expect(format(2)).toMatchObject({ bt: expect.anything(), bb: expect.anything() });
    expect([format(1), format(3)]).toEqual([undefined, undefined]);
  });
  it('deletes and hides only the rows it shows', () => {
    const { s, out, run, col } = filtered();
    expect(hideAxis(s, 'r', 0, 3, true, out)).toMatchObject({
      changes: [{ ids: [s.layout.rows[0], s.layout.rows[2]] }],
    });
    run(deleteAxis(s, 'r', 0, 4, out));
    expect(col('A', 3)).toEqual([2, 4, 6]);
  });
  it('fills down over the rows shown, continuing the series through them', () => {
    const { b, s, out, run, col } = filtered({ B1: '10', B2: '99', B3: '20', B4: '77' });
    run(fillRange(b.wb, s.id, g(0, 1, 2), g(0, 1, 6), false, false, out));
    expect(col('B', 7)).toEqual([10, 99, 20, 77, 30, 40, 50]);
    run(fillFromEdge(b.wb, s.id, g(0, 0, 5), 'down', out));
    expect(col()).toEqual([1, 2, 1, 4, 1, 1]);
    run(fillFromEdge(b.wb, s.id, g(0, 0, 5, 1), 'right', out));
    expect(col('B')).toEqual([1, 99, 1, 77, 1, 1]);
    // Up, and back into the source.
    run(fillRange(b.wb, s.id, g(4, 0, 5), g(0, 0, 5), true, false, out));
    expect(col()).toEqual([1, 2, 1, 4, 1, 1]);
    run(fillRange(b.wb, s.id, g(0, 0, 5), g(0, 0, 2), false, false, out));
    expect(col()).toEqual([1, 2, 1, 4, null, null]);
    expect(fillRange(b.wb, s.id, g(1, 0), g(1, 0, 5), false, false, out)).toBeNull();
  });
  it('copies the rows shown, and pastes onto the rows shown, formulas following', () => {
    const { b, s, out, run, col } = filtered({ B1: '=A1*2', B2: '=A2*2', B3: '=A3*2', C2: 'keep' });
    const clip = clipFromRange(b.wb, s.id, g(0, 1, 2), false, out)!;
    expect([clip.rows, clip.values, clip.from.rowsAt]).toEqual([2, [['2'], ['6']], [0, 2]]);
    const done = pasteClip(b.wb, s.id, g(0, 2), clip, 'all', Math.random, out)!;
    run(done.edits[0]!.write);
    expect(done.range).toEqual(g(0, 2, 2));
    // C reads B, one column along: 2*2 and 6*2.
    expect(col('C', 4)).toEqual([4, 'keep', 12, null]);
    // Another project's paste reads each formula from the row it was on.
    const away = { ...clip, from: { ...clip.from, sheetId: 'elsewhere' } };
    run(pasteClip(b.wb, s.id, g(2, 4), away, 'all', Math.random, out)!.edits[0]!.write);
    expect(b.wb.sheet(s.id)!.cells.has(cellKey(s.layout.rows[3]!, s.layout.cols[4]!))).toBe(false);
    // One value over a selection fills only what it shows; text from elsewhere lands on the rows shown.
    const one = clipFromRange(b.wb, s.id, g(5, 0))!;
    run(pasteClip(b.wb, s.id, g(0, 0, 4), one, 'values', Math.random, out)!.edits[0]!.write);
    expect(col()).toEqual([6, 2, 6, 4, 6, 6]);
    run(
      pasteExternal(b.wb, s.id, g(0, 0), [['7'], ['8'], ['9']], 'all', Math.random, out)!.edits[0]!
        .write,
    );
    expect(col()).toEqual([7, 2, 8, 4, 9, 6]);
  });
  it('grows the grid for a paste that runs past its end', () => {
    const b = book({ A1: '1' }, { rows: 3 });
    const s = b.sheets[0]!;
    const out = new Set([s.layout.rows[1]!]);
    const done = pasteExternal(
      b.wb,
      s.id,
      g(0, 0),
      [['7'], ['8'], ['9']],
      'all',
      Math.random,
      out,
    )!;
    expect(done.range).toEqual(g(0, 0, 3));
    expect(done.edits[0]!.write).toMatchObject({ changes: [{ k: 'insertRows' }] });
  });
  it('takes every row in a cut, and says when one would land unseen', () => {
    const { b, s, out } = filtered({ C2: 'keep' });
    const cut = clipFromRange(b.wb, s.id, g(0, 0, 2), true, out)!;
    expect(cut.rows).toBe(3);
    expect(cutLandsUnseen(b.wb, s.id, { r: 0, c: 1 }, cut, out)).toBe(false);
    expect(cutLandsUnseen(b.wb, s.id, { r: 0, c: 2 }, cut, out)).toBe(true);
    expect(cutLandsUnseen(b.wb, s.id, { r: 0, c: 2 }, cut, new Set())).toBe(false);
    // Its own cells, moved on by the cut, are not lost.
    expect(cutLandsUnseen(b.wb, s.id, { r: 0, c: 0 }, cut, out)).toBe(false);
  });
  it('will not shift cells through rows left out', () => {
    const { b, s, out } = filtered();
    expect(shiftCells(b.wb, s.id, g(0, 0), 'insertDown', Math.random, out)).toBe('leftOut');
    expect(shiftCells(b.wb, s.id, g(0, 0, 2), 'deleteLeft', Math.random, out)).toBe('leftOut');
    expect(shiftCells(b.wb, s.id, g(4, 0), 'deleteUp', Math.random, out)).toMatchObject({
      truncated: false,
    });
  });
});

describe('a paste from elsewhere', () => {
  it('keeps a cell’s format for text, and replaces it for a table’s cell', () => {
    const { b, s, run, format, col } = filtered();
    run(formatRanges(b.wb, s.id, [g(0, 0, 2)], { b: true, nf: 'currency', cur: 'EUR' }));
    const paste = (rows: Parameters<typeof pasteExternal>[3], at = 0) =>
      run(pasteExternal(b.wb, s.id, g(at, 0), rows, 'all')!.edits[0]!.write);
    paste([['7']]);
    expect(format(0)).toEqual({ b: true, nf: 'currency', cur: 'EUR' });
    paste([['5%']], 3);
    expect([format(3), col()[3]]).toEqual([{ nf: 'percent' }, 0.05]);
    paste([[{ text: '8', format: { fc: '#ff0000' } }]], 1);
    expect(format(1)).toEqual({ fc: '#ff0000' });
  });
});

describe('Ctrl+Enter', () => {
  it('reads the text in each cell as if typed there, over the rows shown', () => {
    const { b, s, out, run, col, format } = filtered();
    run(formatRanges(b.wb, s.id, [g(0, 1)], { nf: 'text' }));
    run(formatRanges(b.wb, s.id, [g(2, 1)], { nf: 'number', dp: 3 }));
    const w = typeIntoRanges(b.wb, s.id, { r: 4, c: 1 }, [g(0, 1, 4)], '12%', out)!;
    run(w.ok ? w.write : null);
    expect(col('B', 5)).toEqual(['12%', null, 0.12, null, 0.12]);
    expect([format(0, 1)?.nf, format(2, 1)?.nf, format(4, 1)?.nf]).toEqual([
      'text',
      'number',
      'percent',
    ]);
  });
  it('stops at the cells in use when the selection is larger than a sheet may hold', () => {
    const b = book({ A1: '1', B2: '2' }, { rows: 1000, cols: 100 });
    const w = typeIntoRanges(b.wb, b.sheets[0]!.id, { r: 0, c: 0 }, [g(0, 0, 999, 99)], 'x')!;
    expect(w.ok && w.write.kind === 'cells' && w.write.cells.length).toBe(4);
  });
});
