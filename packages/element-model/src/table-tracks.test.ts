import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  addTableColumn,
  addTableRow,
  moveTableColumn,
  moveTableRow,
  pasteIntoTable,
  removeTableColumn,
  removeTableRow,
  setTableCell,
  type TableGrid,
} from './table';
import { HeldCells, HeldOrder } from './table-change';
import { followTracks, keepTracks, matchGrids, type GridFields } from './table-tracks';

// liveworkspace/docs/specs/011-workbench/undo-with-others.md "Tables": which row and column is which.

const grid = (...rows: string[]): GridFields => ({ cells: rows.map((r) => r.split('|')) });
// Where each row and column of `now` was, one step before.
function step(was: GridFields, now: GridFields) {
  followTracks(was, now);
  return matchGrids(now, was);
}

describe('one step read from the two tables', () => {
  it('leaves everything in place when as many are there, whatever the words', () => {
    const still = { rows: [0, 1, 2], cols: [0, 1] };
    expect(step(grid('yes|', '|', '|'), grid('yes|', 'yes|', '|'))).toEqual(still);
    expect(step(grid('a|b', 'c|d', 'e|f'), grid('c|d', 'a|x', 'e|f'))).toEqual(still);
    expect(step(grid('a|b', 'a|b', 'e|f'), grid('a|b', 'e|f', 'e|f'))).toEqual(still);
    expect(step(grid('|', '|', '|'), { ...grid('|', '|', '|'), rowHeights: [9] })).toEqual(still);
  });

  it('leaves the rows an edit did not make again in place', () => {
    const was = { ...grid('a', 'b'), cellStyles: [[null], [null]] };
    const typed = { ...was, cells: [was.cells[0]!, ['x']] };
    expect(step(was, typed).rows).toEqual([0, 1]);
    const plain = grid('a', 'b');
    expect(step(plain, { cells: [plain.cells[0]!, ['x']] }).rows).toEqual([0, 1]);
  });

  it('reads a plain reorder as moved, the shortest way', () => {
    expect(step(grid('a', 'b', 'c', 'd'), grid('b', 'c', 'a', 'd')).rows).toEqual([1, 2, 0, 3]);
    expect(step(grid('a', 'b', 'c', 'd'), grid('c', 'a', 'b', 'd')).rows).toEqual([2, 0, 1, 3]);
    expect(step(grid('a', '', '', ''), grid('', '', 'a', '')).rows).toEqual([1, 2, 0, 3]);
    expect(step(grid('a', 'b', 'c', 'd'), grid('b', 'a', 'd', 'c')).rows).toEqual([1, 0, 3, 2]);
    expect(step(grid('a|b|c', '1|2|3'), grid('c|a|b', '3|1|2')).cols).toEqual([2, 0, 1]);
    // A move of a column before any shuffle of rows.
    expect(step(grid('x|', 'x|x', '|', '|x'), grid('|x', 'x|x', '|', 'x|'))).toEqual({
      rows: [0, 1, 2, 3],
      cols: [1, 0],
    });
  });

  it('counts looks and sizes in what moved', () => {
    const was = { ...grid('|', '|'), cellStyles: [[{ bold: true }, null], []], rowHeights: [40] };
    const now = { ...grid('|', '|'), cellStyles: [[], [{ bold: true }]], rowHeights: [null, 40] };
    expect(step(was, now).rows).toEqual([1, 0]);
    expect(step(was, { ...now, ...grid('|', '|'), rowHeights: [40, null] }).rows).toEqual([0, 1]);
    expect(
      step({ ...grid('|', '|'), cellStyles: [[], []] }, { ...was, ...grid('|', '|') }).rows,
    ).toEqual([0, 1]);
    const wide = { ...grid('|'), colWidths: [40, null] };
    expect(step(wide, { ...grid('|'), colWidths: [null, 40] }).cols).toEqual([1, 0]);
    expect(step(wide, { ...grid('|'), colWidths: [50, null] }).cols).toEqual([0, 1]);
  });

  it('keeps the order of the rest when rows or columns came or went', () => {
    expect(step(grid('a', 'b', 'c'), grid('a', 'c')).rows).toEqual([0, 2]);
    expect(step(grid('a|b|c'), grid('b|c')).cols).toEqual([1, 2]);
    expect(step(grid('a', 'b'), grid('', 'a', 'b')).rows).toEqual([-1, 0, 1]);
    // Typed in the last row, then one more below it (Tab).
    expect(step(grid('h|k', '|'), grid('h|k', 'no|', '|')).rows).toEqual([0, 1, -1]);
    // A row by its look or its height.
    const tall = { ...grid('', '', ''), rowHeights: [null, 40, null] };
    expect(step(tall, { ...grid('', ''), rowHeights: [40, null] }).rows).toEqual([1, 2]);
    const wide = { ...grid('||'), colWidths: [null, 40, null] };
    expect(step(wide, { ...grid('|'), colWidths: [40, null] }).cols).toEqual([1, 2]);
  });

  it('knows a row by its words where both changed in number', () => {
    expect(step(grid('a|b', 'c|d'), grid('n||', 'a||b', 'c||d'))).toEqual({
      rows: [-1, 0, 1],
      cols: [0, -1, 1],
    });
  });

  it('sets equal ends aside in a table too big to compare, and pairs by place what is left', () => {
    const rows = (n: number, from: string) =>
      Array.from({ length: n }, (_, i) => Array.from({ length: 20 }, () => `${from}${i}`));
    const big = rows(200, 'a');
    const added = step({ cells: big }, { cells: [rows(1, 'n')[0]!, ...big] }).rows;
    expect([added[0], added[1], added[200]]).toEqual([-1, 0, 199]);
    const other = step({ cells: big }, { cells: rows(201, 'b') }).rows;
    expect([other[0], other[199], other[200]]).toEqual([0, 199, -1]);
  });

  it(`reads one typed cell of 1,000 inside ${cpuBudgetMs(1)} ms`, () => {
    const cells = (word: string) =>
      Array.from({ length: 50 }, (_, r) =>
        Array.from({ length: 20 }, (_, c) => (r === 49 && c === 19 ? word : 'yes')),
      );
    const was = { cells: cells('') };
    expect(cpuLeastMsOf(() => void step(was, { cells: cells('no') }))).toBeLessThan(cpuBudgetMs(1));
  });
});

describe('many steps', () => {
  const blank = (): TableGrid => ({ cells: [['', ''], ['', ''], ['', '']] }); // prettier-ignore

  it('tells every row and column apart after the table helpers, with nothing written anywhere', () => {
    const was = blank();
    const now = [
      (t: TableGrid) => addTableRow(t, 1),
      (t: TableGrid) => setTableCell(t, 0, 0, ''),
      (t: TableGrid) => moveTableRow(t, 0, 3),
      (t: TableGrid) => removeTableRow(t, 1),
      (t: TableGrid) => addTableColumn(t, 0),
      (t: TableGrid) => moveTableColumn(t, 2, 0),
      (t: TableGrid) => removeTableColumn(t, 2),
      (t: TableGrid) => pasteIntoTable(t, 2, 1, [['', ''], ['']]),
    ].reduce((t, edit) => edit(t), was);
    // Rows: 0 n 1 2, then n 1 2 0, n 2 0, and one pasted. Columns: n 0 1, then 1 n 0, 1 n, and one pasted.
    expect(matchGrids(now, was)).toEqual({ rows: [-1, 2, 0, -1], cols: [1, -1, -1] });
    const empty = { cells: [] as string[][] };
    expect(matchGrids(addTableRow(empty), empty)).toEqual({ rows: [-1], cols: [-1] });
  });

  it('follows a step again only where it was noted from another table', () => {
    const was = blank();
    const now = moveTableRow(was, 0, 2);
    followTracks(was, now);
    followTracks(was, was);
    expect(matchGrids(now, was).rows).toEqual([1, 2, 0]);
    const elsewhere = blank();
    keepTracks(elsewhere.cells, now.cells);
    followTracks(was, now);
    expect(matchGrids(now, was).rows).toEqual([0, 1, 2]);
  });

  it('reads two copies never one step apart as if they were', () => {
    expect(matchGrids(grid('a', 'c'), grid('a', 'b', 'c'))).toEqual({ rows: [0, 2], cols: [0] });
  });
});

describe('what two copies held where a change took the same', () => {
  it('is the same order where the rows in both stand in one order', () => {
    const held = new HeldOrder([2, -1, 0, 1]);
    expect(held.covers(new HeldOrder([2, 0]))).toBe(true);
    expect(held.covers(new HeldOrder([0, 2]))).toBe(false);
    expect(held.covers(null)).toBe(false);
  });

  it('is nothing more where a removed row held no other cell', () => {
    const held = new HeldCells(new Map<number | 'size', unknown>([[0, ['a', null]], ['size', 40]])); // prettier-ignore
    expect(held.covers(new HeldCells(new Map([[0, ['a', null]]])))).toBe(true);
    expect(held.covers(new HeldCells(new Map([[0, ['b', null]]])))).toBe(false);
    expect(held.covers(new HeldCells(new Map([[1, ['a', null]]])))).toBe(false);
    expect(held.covers(null)).toBe(false);
  });
});
