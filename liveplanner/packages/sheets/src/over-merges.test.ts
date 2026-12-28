// Writing over a merged cell (docs/specs/029-sheets/sheet.md "Formatting"): no value is left in a cell it covers, where
// a sum counts it and nobody sees it.
import { describe, expect, it } from 'vitest';
import { book } from './testing/book';
import { readRange, writeRows } from './a1-io';
import { fillRange, mergeRange, typeIntoRanges } from './commands';
import { clipFromRange } from './clipboard';
import { pasteClip, pasteCut, pasteExternal } from './commands-paste';
import { shiftCells } from './commands-shift';
import { applySheetWrite, type SheetWrite } from './store';

const ctx = { now: 1, by: { id: '', name: '', color: '#000000' } };
const g = (r1: number, c1: number, r2 = r1, c2 = c1) => ({ r1, c1, r2, c2 });

// A1:A2 merged, C1 summing column A.
function merged(cells: Record<string, string> = {}) {
  const b = book({ C1: '=SUM(A1:A6)', ...cells });
  const id = b.sheets[0]!.id;
  const run = (w: SheetWrite) => {
    const r = applySheetWrite(b.sheets[0]!, w, ctx);
    b.sheets[0] = r.sheet;
    b.wb.updateSheet(r.sheet);
  };
  run(mergeRange(b.sheets[0]!, g(0, 0, 1), 'all')!.write);
  return { b, id, run, merges: () => b.sheets[0]!.layout.merges?.length ?? 0 };
}

describe('a merged cell', () => {
  it('takes one pasted cell, a fill and Ctrl+Enter once', () => {
    const { b, id, run, merges } = merged({ B1: '5' });
    run(pasteClip(b.wb, id, g(0, 0, 1), clipFromRange(b.wb, id, g(0, 1))!, 'all')!.edits[0]!.write);
    expect([b.v('A1'), b.v('A2'), b.v('C1')]).toEqual([5, null, 5]);
    run(pasteExternal(b.wb, id, g(0, 0, 1), [['6']], 'all')!.edits[0]!.write);
    expect(b.v('C1')).toBe(6);
    const typed = typeIntoRanges(b.wb, id, { r: 0, c: 0 }, [g(0, 0, 1)], '7')!;
    if (typed.ok) run(typed.write);
    expect(b.v('C1')).toBe(7);
    run(fillRange(b.wb, id, g(0, 1, 1), g(0, 0, 1, 1))!);
    expect([b.v('A1'), b.v('A2'), merges()]).toEqual([5, null, 1]);
  });
  it('is taken apart by a block with a value for a cell it covers', () => {
    const { b, id, run, merges } = merged({ B1: '5', B2: '8' });
    // Nothing for the covered cell: the merge stands.
    run(pasteExternal(b.wb, id, g(0, 0), [['1'], ['']], 'all')!.edits[0]!.write);
    expect(merges()).toBe(1);
    run(
      pasteCut(b.wb, id, { r: 0, c: 0 }, clipFromRange(b.wb, id, g(0, 1, 1), true)!)!.edits[0]!
        .write,
    );
    expect([b.v('A1'), b.v('A2'), b.v('C1'), merges()]).toEqual([5, 8, 13, 0]);
  });
  it('is taken apart by an agent’s value for a cell it covers, and stands for one that is not', () => {
    const { b, id, run, merges } = merged();
    const set = (at: string, rows: (string | number | null)[][]) => {
      const w = writeRows(b.wb, id, at, rows);
      if (w.ok) run(w.write);
    };
    set('A1', [[3], [null]]);
    expect([b.v('C1'), merges()]).toEqual([3, 1]);
    set('A1', [[3], [4]]);
    expect([b.v('A2'), b.v('C1'), merges()]).toEqual([4, 7, 0]);
  });
  it('is no matter to a range past the sheet, which is refused rather than read as empty', () => {
    const { b, id } = merged();
    const past = { ok: false, error: 'range_invalid', past: true };
    expect(readRange(b.wb, id, 'A900:B901')).toEqual(past);
    expect(writeRows(b.wb, id, 'A10001', [[1]])).toEqual(past);
    expect(writeRows(b.wb, id, 'GS1', [[1]])).toEqual(past);
  });
  it('is taken apart by cells moving up into it, the deleted ones cleared', () => {
    const { b, id, run, merges } = merged({ A3: '3', A4: '4', B1: 'gone' });
    const moved = shiftCells(b.wb, id, g(0, 0, 0, 1), 'deleteUp');
    for (const e of (moved as { edits: { write: SheetWrite }[] }).edits) run(e.write);
    expect([b.v('A1'), b.v('A2'), b.v('A3'), b.v('B1'), merges()]).toEqual([null, 3, 4, null, 0]);
  });
});
