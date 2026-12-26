import { describe, expect, it } from 'vitest';
import { readRange } from '../a1-io';
import { clipFromRange } from '../clipboard';
import { pasteClip } from '../commands-paste';
import { findMatches } from '../find';
import { fittedWidths } from '../fit-widths';
import { sheetCsvText } from '../sheet-csv';
import { book } from '../testing/book';

// docs/specs/029-sheets/formulas.md "Arrays and spills".
const names = (b: ReturnType<typeof book>, name: string, r2: number) => {
  const own = b.sheets[0]!;
  const { rows, cols } = own.layout;
  const range = { r1: rows[0]!, c1: cols[0]!, r2: rows[r2]!, c2: cols[0]! };
  b.wb.updateSheet({ ...own, layout: { ...own.layout, names: [{ name, ...range }] } });
};

describe('a reference to a spilling cell', () => {
  it('reads its first value alone; with # it reads the whole spill', () => {
    const b = book({
      A1: '=SEQUENCE(4)',
      C1: '=A1',
      D1: '=A1*10',
      E1: '=SUM(A1)',
      F1: '=COUNTA(A1)',
      G1: '=CONCAT(A1,"z")',
      H1: '=SUM(A1#)',
      I1: '=A1&"x"',
    });
    expect(['C1', 'C2', 'D1', 'D2', 'E1', 'F1', 'G1', 'H1', 'I1', 'I2'].map((a) => b.v(a))).toEqual(
      [1, null, 10, null, 1, 1, '1z', 10, '1x', null],
    );
  });
});

describe('open references over spills', () => {
  it('read to the last spilled cell, and follow it as it grows, shrinks and goes', () => {
    const b = book({ A1: '=SEQUENCE(C1)', C1: '10', D1: '=SUM(A:A)', E1: '=COUNTA(A2:A)' });
    const both = () => [b.v('D1'), b.v('E1')];
    expect(both()).toEqual([55, 9]);
    b.set('C1', '20');
    expect(both()).toEqual([210, 19]);
    b.set('C1', '3');
    expect(both()).toEqual([6, 2]);
    b.set('A1', '5');
    expect(both()).toEqual([5, 0]);
  });
  it('read a whole row across a spill', () => {
    expect(book({ A1: '1', B1: '=TRANSPOSE(SEQUENCE(4))', A2: '=SUM(1:1)' }).v('A2')).toBe(11);
  });
  it('let a spill sized by another column’s count work out, whichever is read first', () => {
    const cells = { A1: '=SEQUENCE(C1)', B1: '1', B2: '1', B3: '1', C1: '=COUNTA(B:B)' };
    for (const order of [
      ['A3', 'C1'],
      ['C1', 'A3'],
    ]) {
      const b = book(cells);
      expect(order.map((a) => b.v(a))).toEqual([3, 3]);
    }
  });
  it('stop when two spills keep feeding each other', () => {
    const b = book({ E1: '=SEQUENCE(COUNTA(F2:F)+2)', F1: '=SEQUENCE(COUNTA(E2:E)+2)' });
    expect([b.v('E1'), b.v('F1')]).not.toContain(null);
  });
});

describe('a value kept from before a spill grew', () => {
  it('is worked out again on the first read', () => {
    const b = book({
      A1: '=SUM(D3:D10)',
      D1: '=FILTER(F1:F5,F1:F5>3)',
      F1: '4',
      F2: '5',
      F3: '1',
      F4: '1',
    });
    expect([b.v('A1'), b.v('D1')]).toEqual([0, 4]);
    b.set('F3', '9');
    expect(b.v('A1')).toBe(9);
  });
});

describe('a named range of several cells', () => {
  it('spills, its cells right whichever is read first; a name for one cell never does', () => {
    const b = book({ A1: '1', A2: '2', A3: '3', C1: '=Costs*2' });
    names(b, 'Costs', 2);
    expect(['C3', 'C2', 'C1'].map((a) => b.v(a))).toEqual([6, 4, 2]);
    names(b, 'Costs', 0);
    expect(['C3', 'C1'].map((a) => b.v(a))).toEqual([null, 2]);
  });
});

describe('what reads a whole sheet takes in its spilled cells', () => {
  const b = () => book({ B1: '=SEQUENCE(3)*1000000000000' });
  const id = 'sheet0xx';
  it('how far it is filled, a CSV, an agent’s read, Find and fitted widths', () => {
    const { wb } = b();
    expect(wb.extent(id)).toEqual({ rows: 1, cols: 2 });
    expect(wb.filled(id)).toEqual({ rows: 3, cols: 2 });
    expect([...wb.spilledCells(id)]).toEqual([
      { r: 1, c: 1 },
      { r: 2, c: 1 },
    ]);
    expect(sheetCsvText(wb, wb.sheet(id)!).trim().split('\n')).toHaveLength(3);
    expect(readRange(wb, id)).toMatchObject({ ok: true, range: 'A1:B3' });
    expect(findMatches(wb, id, '3000')).toEqual([{ r: 2, c: 1 }]);
    const long = book({ B1: '=TRANSPOSE(SPLIT("a,a much longer value than the first",","))' });
    expect(fittedWidths(long.wb, id, [1]).get(1)).toBeGreaterThan(200);
  });
  it('a copy of spilled cells without their formula pastes what they show', () => {
    const { wb } = book({ A1: '=SEQUENCE(3)', C1: '=SPLIT("x,y",",")', E1: '=TRUE' });
    const pasted = (r1: number, c1: number, r2: number, c2: number, cut = false) => {
      const clip = clipFromRange(wb, id, { r1, c1, r2, c2 }, cut)!;
      const at = { r1: 9, c1: 6, r2: 9, c2: 6 };
      const { write } = pasteClip(wb, id, at, clip, 'all')!.edits[0]!;
      return write.kind === 'cells' ? write.cells.map((x) => x.i) : [];
    };
    expect(pasted(1, 0, 2, 0)).toEqual([{ n: 2 }, { n: 3 }]);
    expect(pasted(0, 3, 1, 3)).toEqual([{ s: 'y' }, null]);
    // With the formula among them it spills again where it lands, so its cells stay empty.
    expect(pasted(0, 0, 1, 0)[1]).toBeNull();
    // A cut moves inputs, and a spilled cell has none.
    expect(pasted(1, 0, 1, 0, true)).toEqual([null]);
  });
});
