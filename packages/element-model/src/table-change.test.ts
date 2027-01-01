import { describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { seededRandom } from '@liveworkspace/model-core/seeded-random';
import { tableChange, tablePatchNow, withTableChange, type GridFields } from './table-change';
import {
  addTableColumn,
  addTableRow,
  moveTableColumn,
  moveTableRow,
  removeTableColumn,
  removeTableRow,
  setTableCell,
} from './table';

// liveworkspace/docs/specs/011-workbench/undo-with-others.md "Tables".

const grid = (...rows: string[]): GridFields => ({ cells: rows.map((r) => r.split('|')) });
const text = (g: GridFields) => g.cells.map((r) => r.join('|'));
function put(mine: GridFields, before: GridFields, after: GridFields) {
  const leave = vi.fn();
  const change = tableChange(before, after)!;
  const out = withTableChange(mine, change, leave);
  return { out, rows: text(out), left: leave.mock.calls.map(([what]) => what as string) };
}

describe('tableChange', () => {
  it('is nothing when nothing changed, and lists the cells when no row or column moved', () => {
    expect(tableChange(grid('a|b'), grid('a|b'))).toBeNull();
    expect(tableChange(grid('a|b', 'c|d'), grid('a|B', 'c|D'))!.cells).toEqual([
      [0, 1],
      [1, 1],
    ]);
    expect(tableChange(grid('a|b'), grid('a|b', '|'))!.cells).toBeNull();
  });

  it('lists a cell whose look alone changed', () => {
    const after = { ...grid('a|b'), cellStyles: [[null, { bold: true }]] };
    expect(tableChange(grid('a|b'), after)!.cells).toEqual([[0, 1]]);
  });
});

describe('withTableChange', () => {
  it('writes only their cells, and hands back the same table when it has them already', () => {
    const mine = grid('a|b', 'c|d');
    const { out, rows, left } = put(mine, grid('A|b', 'c|d'), grid('A|b', 'c|D'));
    expect(rows).toEqual(['a|b', 'c|D']);
    expect(left).toEqual([]);
    expect(out.cells[0]).toBe(mine.cells[0]);
    const has = grid('a|b', 'c|D');
    expect(put(has, grid('A|b', 'c|d'), grid('A|b', 'c|D')).out).toBe(has);
  });

  it('leaves a cell both changed as theirs', () => {
    expect(put(grid('a'), grid('mine'), grid('theirs'))).toMatchObject({
      rows: ['theirs'],
      left: ['cell:0:0'],
    });
  });

  it('follows a row or a column either moved', () => {
    const [was, swapped] = [grid('a|1', 'b|2', 'c|3'), grid('b|2', 'a|1', 'c|3')];
    expect(put(was, swapped, grid('b|2', 'a|X', 'c|3')).rows).toEqual(['a|X', 'b|2', 'c|3']);
    expect(put(was, grid('a|1', 'b|2', 'c|mine'), grid('b|2', 'a|1', 'c|mine')).rows).toEqual([
      'b|2',
      'a|1',
      'c|3',
    ]);
    expect(put(was, grid('1|a', '2|b', '3|c'), grid('1|a', '2|B', '3|c')).rows).toEqual([
      'a|1',
      'B|2',
      'c|3',
    ]);
    expect(put(was, swapped, grid('c|3', 'b|2', 'a|1')).left).toContain('rows');
    expect(
      put(grid('a|b|c', '1|2|3'), grid('b|a|c', '2|1|3'), grid('c|b|a', '3|2|1')).left,
    ).toContain('cols');
  });

  it('matches a row rewritten beside one added, by its words or else by its place', () => {
    // `b` became `b!`, its other words kept, and a row came before it.
    expect(
      put(
        grid('a|1', 'b|2', 'c|3'),
        grid('a|mine', 'b|2', 'c|3'),
        grid('a|mine', 'n|n', 'b!|2', 'c|3'),
      ).rows,
    ).toEqual(['a|1', 'n|n', 'b!|2', 'c|3']);
    // Rewritten whole, beside the row above it.
    expect(put(grid('a', 'b', 'c'), grid('A', 'b', 'c'), grid('A', 'x', 'n', 'c')).rows).toEqual([
      'a',
      'x',
      'n',
      'c',
    ]);
    // And where only the row below it is known.
    expect(put(grid('x', 'y', 'c'), grid('p', 'q', 'c'), grid('p', 'q', 'c', 'n')).rows).toEqual([
      'x',
      'y',
      'c',
      'n',
    ]);
    expect(put(grid('q', 'c'), grid('m', 'p', 'c'), grid('m', 'P', 'c')).rows).toContain('P');
  });

  it('tells of a row or column they removed with my words in it, and one of mine they wrote in', () => {
    expect(put(grid('h|k', 'a|b'), grid('h|k', 'mine|b'), grid('h|k'))).toMatchObject({
      rows: ['h|k'],
      left: ['row:1'],
    });
    expect(put(grid('h|k', 'x|b'), grid('h|k', 'x|mine'), grid('h', 'x'))).toMatchObject({
      rows: ['h', 'x'],
      left: ['col:1'],
    });
    expect(put(grid('h|k'), grid('h|k', '|'), grid('h|k', '|new'))).toMatchObject({
      rows: ['h|k', '|new'],
      left: ['row:1'],
    });
    expect(put(grid('h', 'k'), grid('h|', 'k|'), grid('h|', 'k|new'))).toMatchObject({
      rows: ['h|', 'k|new'],
      left: ['col:1'],
    });
  });

  it('tells of a row or column they removed that I had styled or sized', () => {
    const tall = { ...grid('h', 'a'), rowHeights: [null, 40] };
    expect(put(grid('h', 'a'), tall, grid('h')).left).toEqual(['row:1']);
    expect(put(tall, grid('h', 'a'), grid('h')).left).toEqual(['row:1']);
    const bold = { ...grid('h|k'), cellStyles: [[null, { bold: true }]] };
    expect(put(grid('h|k'), bold, grid('h')).left).toEqual(['col:1']);
    expect(put(grid('h', 'a'), grid('h', 'a'), grid('h')).left).toEqual([]);
  });

  it('puts the same words back in other rows as the other rows they are', () => {
    // A blank row I moved past another, and a word of theirs in the second of them.
    const mine = grid('', '', 'x');
    const before = moveTableRow(mine as { cells: string[][] }, 0, 1);
    const after = { cells: [[''], ['theirs'], ['x']] };
    expect(put(mine, before, after).rows).toEqual(['theirs', '', 'x']);
    expect(
      text(withTableChange(mine, tableChange(before, grid('', '', 'x', ''))!, vi.fn())),
    ).toEqual(['', '', 'x', '']);
  });

  it('takes theirs whole when together nothing, or too much, would be left', () => {
    expect(put(grid('a'), grid('a', ''), grid(''))).toMatchObject({ rows: [''] });
    expect(put(grid('a'), grid('a', 'b'), grid('b'))).toMatchObject({
      rows: ['b'],
      left: ['grid'],
    });
    const tall = (n: number, from: string): GridFields => ({
      cells: Array.from({ length: n }, (_, i) => [`${from}${i}`]),
    });
    const both = put({ cells: [...tall(600, 'm').cells, ['k']] }, grid('k'), {
      cells: [['k'], ...tall(600, 't').cells],
    });
    expect(both.left).toEqual(['grid']);
    expect(both.rows).toHaveLength(601);
  });

  it('keeps sizes and looks beside their rows and columns', () => {
    const before = { ...grid('a|b', 'c|d'), rowHeights: [10, null], colWidths: [50, null] };
    const mine = { ...grid('a|b', 'c|d'), rowHeights: [null, null], colWidths: [null, null] };
    const after = {
      cells: [
        ['a', 'b'],
        ['', ''],
        ['c', 'd'],
      ],
      cellStyles: [
        [null, null],
        [{ bold: true }, null],
        [null, null],
      ],
      rowHeights: [10, 30, null],
      colWidths: [50, 70],
    };
    expect(put(mine, before, after).out).toEqual({
      cells: after.cells,
      cellStyles: after.cellStyles,
      rowHeights: [null, 30, null],
      colWidths: [null, 70],
    });
  });

  it('tells of a size both set, but not of a row grown for the words in it', () => {
    const at = (h: number, cell: string): GridFields => ({ ...grid(cell), rowHeights: [h] });
    expect(put(at(10, 'a'), at(20, 'a'), at(30, 'a')).left).toEqual(['rowHeights:0']);
    expect(put(at(10, '|'), at(20, 'mine|'), at(30, 'mine|theirs')).left).toEqual([]);
    const wide = (w: number): GridFields => ({ ...grid('a'), colWidths: [w] });
    expect(put(wide(10), wide(20), wide(30))).toMatchObject({
      out: { colWidths: [30] },
      left: ['colWidths:0'],
    });
  });

  it('changes a look in a table that had none, or has too short a list', () => {
    const look = (v: unknown[][]): GridFields => ({ ...grid('a|b', 'c|d'), cellStyles: v });
    const before = grid('A|b', 'c|d');
    const after = {
      ...before,
      cellStyles: [
        [null, { bold: true }],
        [null, null],
      ],
    };
    expect(put(grid('a|b', 'c|d'), before, after).out.cellStyles).toEqual(after.cellStyles);
    expect(put(look([[null, null]]), before, after).out.cellStyles).toEqual(after.cellStyles);
    expect(
      put(
        look([
          [null, { italic: true }],
          [null, null],
        ]),
        before,
        after,
      ).left,
    ).toEqual(['look:0:1']);
  });

  it('keeps looks beside a column they added and one I removed', () => {
    const bold = { bold: true };
    const mine = { ...grid('a|b'), cellStyles: [[bold, null]] };
    const before = { ...grid('b'), cellStyles: [[null]] };
    const after = { ...grid('b|n'), cellStyles: [[null, { italic: true }]] };
    expect(put(mine, before, after).out).toMatchObject({
      cells: [['a', 'b', 'n']],
      cellStyles: [[bold, null, { italic: true }]],
    });
  });

  it('reads a ragged or empty grid', () => {
    const ragged: GridFields = { cells: [['a', 'b'], ['c']] };
    expect(put(ragged, grid('a|b', 'c|d'), grid('a|b', 'c|D', 'e|f')).rows).toEqual([
      'a|b',
      'c|D',
      'e|f',
    ]);
    expect(put({ cells: [] }, { cells: [] }, grid('a')).rows).toEqual(['a']);
  });

  it('pairs by place where too many rows were rewritten to compare their words', () => {
    const rows = (n: number, from: string): GridFields => ({
      cells: Array.from({ length: n }, (_, i) => [`${from}${i}`, 'same']),
    });
    const { rows: out } = put(rows(150, 'a'), rows(150, 'b'), rows(151, 'c'));
    expect(out).toHaveLength(151);
    expect(out).toContain('c150|same');
  });

  it('reads a short row as blank, and tells of a column they removed from under it', () => {
    const mine: GridFields = { cells: [['h', 'k'], ['x']] };
    expect(put(mine, grid('h|k', 'x|mine'), grid('h', 'x'))).toMatchObject({
      rows: ['h', 'x'],
      left: ['col:1'],
    });
    const short: GridFields = { cells: [['h', 'k'], ['y'], ['z']] };
    expect(put(short, grid('h|k', 'X|', 'Z|'), grid('h|k', 'X|new', 'Z|')).rows).toEqual([
      'h|k',
      'y|new',
      'z',
    ]);
  });

  it('writes two looks in one row', () => {
    const after = { ...grid('a|b'), cellStyles: [[{ bold: true }, { bold: true }]] };
    expect(put(grid('a|b'), grid('a|b'), after).out.cellStyles).toEqual(after.cellStyles);
  });

  it('never loses a word the other person wrote, whatever both did', () => {
    const rand = seededRandom(7);
    const upTo = (n: number) => Math.floor(rand() * n);
    let word = 0;
    const edit = (t: GridFields, who: string): GridFields => {
      const g = t as { cells: string[][] };
      const [rows, cols] = [g.cells.length, g.cells[0]!.length];
      const roll = upTo(10);
      if (roll < 5) return setTableCell(g, upTo(rows), upTo(cols), `${who}${word++}`);
      if (roll === 5) return addTableRow(g, upTo(rows + 1));
      if (roll === 6) return addTableColumn(g, upTo(cols + 1));
      if (roll === 7)
        return rand() < 0.5 ? removeTableRow(g, upTo(rows)) : removeTableColumn(g, upTo(cols));
      if (roll === 8) return moveTableRow(g, upTo(rows), upTo(rows));
      return moveTableColumn(g, upTo(cols), upTo(cols));
    };
    for (let n = 0; n < 2_000; n++) {
      const mine: GridFields = {
        cells: Array.from({ length: 1 + upTo(4) }, () =>
          Array.from({ length: 1 + upTo(3) }, () => '').map(() =>
            rand() < 0.5 ? '' : `b${word++}`,
          ),
        ),
      };
      const width = mine.cells[0]!.length;
      const square = {
        cells: mine.cells.map((r) => Array.from({ length: width }, (_, c) => r[c] ?? '')),
      };
      let before: GridFields = square;
      for (let k = upTo(4); k > 0; k--) before = edit(before, 'mine');
      let after = before;
      for (let k = 1 + upTo(3); k > 0; k--) after = edit(after, 'theirs');
      const change = tableChange(before, after);
      if (!change) continue;
      const out = withTableChange(square, change, () => {});
      const words = new Set(out.cells.flat());
      for (const t of after.cells.flat()) if (t.startsWith('theirs')) expect(words).toContain(t);
      expect(new Set(out.cells.map((r) => r.length)).size).toBe(1);
      // With no edit of my own in between, the older copy simply becomes theirs.
      expect(text(withTableChange(before, change, () => {}))).toEqual(text(after));
    }
  });

  it(`puts a row added to a table of 50,000 cells under another inside ${cpuBudgetMs(150)} ms`, () => {
    const big = (head: string): string[][] =>
      Array.from({ length: 998 }, (_, r) =>
        Array.from({ length: 50 }, (_, c) => (r === 0 && c === 0 ? head : `${r}:${c}`)),
      );
    const before = { cells: big('mine') };
    const after = { cells: [...big('mine'), Array.from({ length: 50 }, () => 'theirs')] };
    const run = () => withTableChange({ cells: big('') }, tableChange(before, after)!, () => {});
    expect(run().cells[0]![0]).toBe('');
    expect(cpuLeastMsOf(run, 3)).toBeLessThan(cpuBudgetMs(150));
  });
});

describe('tablePatchNow: a patch made from the table as it was last drawn', () => {
  const drawn = grid('a|b', '|');

  it('is the patch itself when nobody changed the table since, or nothing was drawn', () => {
    const patch = {
      cells: setTableCell(
        {
          cells: [
            ['a', 'b'],
            ['', ''],
          ],
        },
        1,
        0,
        'mine',
      ).cells,
    };
    expect(tablePatchNow({ ...drawn }, drawn, patch)).toBe(patch);
    expect(tablePatchNow(grid('x|y'), undefined, patch)).toBe(patch);
  });

  it('writes only what it changed over an edit that landed since', () => {
    const now = { ...grid('a|theirs', '|'), colWidths: [0.5, 0.5] };
    const patch = {
      cells: setTableCell(
        {
          cells: [
            ['a', 'b'],
            ['', ''],
          ],
        },
        1,
        0,
        'mine',
      ).cells,
    };
    expect(tablePatchNow(now, drawn, patch)).toEqual({
      cells: [
        ['a', 'theirs'],
        ['mine', ''],
      ],
    });
    // A row of theirs above: the word still goes in the row it was typed in.
    const grown = grid('new|', 'a|b', '|');
    expect(text({ cells: tablePatchNow(grown, drawn, patch).cells! })).toEqual([
      'new|',
      'a|b',
      'mine|',
    ]);
  });

  it('is nothing when it changed nothing', () => {
    expect(tablePatchNow(grid('a|c', '|'), drawn, { cells: [...drawn.cells] })).toEqual({});
  });
});
