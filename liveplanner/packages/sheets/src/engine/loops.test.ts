// Circular formulas and spills that wait for a formula (docs/specs/029-sheets/formulas.md "Errors", "Arrays and
// spills"): the same sheet shows the same values whichever cell is read first.
import { describe, expect, it } from 'vitest';
import { book } from '../testing/book';

describe('circular formulas', () => {
  it.each([[['A1', 'B1']], [['B1', 'A1']]])(
    'every cell of a loop is #REF!, one that tests for errors too, read %s',
    (order) => {
      const b = book({ A1: '=IFERROR(B1, 0)+1', B1: '=A1+1' });
      for (const cell of order) expect(b.v(cell)).toMatchObject({ e: '#REF!' });
      b.set('B1', '4');
      expect(b.v('A1')).toBe(5);
    },
  );

  it.each(['=COUNT(A:A)', '=COUNTA(A1:A5)', '=COUNTIF(A1:A5, ">0")', '=ISERROR(A3)'])(
    '%s in the range it reads is circular, never a count that leaves itself out',
    (formula) => {
      const b = book({ A1: '1', A2: '2', A3: formula });
      expect(b.v('A3')).toMatchObject({ e: '#REF!', why: 'Circular reference: A3 → A3' });
    },
  );

  it('a formula that only asks where it is reads nothing of itself', () => {
    const b = book({ A3: '=ROW(A3)', A4: '=ROWS(A1:A9)' });
    expect([b.v('A3'), b.v('A4')]).toEqual([3, 9]);
  });
});

describe('a spill that reads a formula reading an empty cell', () => {
  const cells = { A1: '=SORT(C1:C3)', B1: '=C1:C2*2', C1: '=B9+1', C2: '5', C3: '2' };
  it.each(['A1', 'A3', 'B1', 'B2', 'C1'])(
    'is no loop when it does not reach it, read %s first',
    (first) => {
      const b = book(cells);
      b.v(first);
      expect(['A1', 'A2', 'A3', 'B1', 'B2', 'C1'].map((a) => b.v(a))).toEqual([1, 2, 5, 2, 10, 1]);
      b.set('B9', '3');
      expect(['A1', 'A2', 'A3', 'B1', 'B2', 'C1'].map((a) => b.v(a))).toEqual([2, 4, 5, 8, 10, 4]);
    },
  );

  it.each(['B1', 'C1'])('is a loop when it fills it, read %s first', (first) => {
    const b = book({ B1: '=C1:C2*2', C1: '=B2+1', C2: '3' });
    b.v(first);
    expect(b.v('B1')).toMatchObject({ e: '#REF!', why: 'Circular reference: B1 → B1' });
    expect([b.v('B2'), b.v('C1')]).toEqual([null, 1]);
  });
});
