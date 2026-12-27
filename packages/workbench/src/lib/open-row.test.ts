import { describe, expect, it } from 'vitest';
import { followCell, followIndex } from './open-row';

// liveworkspace/docs/specs/011-workbench/label-editor.md "Someone else's change under an open editor".

describe('followIndex', () => {
  const rows = ['a', 'b', 'c'];
  it.each([
    ['a row added above', ['a', 'new', 'b', 'c'], 1, 2],
    ['a row added below', ['a', 'b', 'new', 'c'], 1, 1],
    ['a row deleted above', ['b', 'c'], 1, 0],
    ['a row deleted below', ['a', 'b'], 1, 1],
    ['the row itself deleted', ['a', 'c'], 1, null],
    ['moved to the end', ['a', 'c', 'b'], 1, 2],
    ['edited in place', ['a', 'B', 'c'], 1, 1],
    ['a row added while another was edited', ['new', 'a', 'B', 'c'], 1, 2],
    ['a new row past the end', ['new', 'a', 'b', 'c'], 3, 4],
  ])('%s', (_, after, i, to) => {
    expect(followIndex(rows, after, i)).toBe(to);
  });

  it('never moves to a row that reads the same as others', () => {
    expect(followIndex(['', 'x', ''], ['y', 'x', ''], 0)).toBe(0);
  });
});

describe('followCell', () => {
  const cells = [
    ['a', 'b'],
    ['c', 'd'],
  ];
  const at = { r: 1, c: 1 };
  it('follows rows and columns added, moved and deleted', () => {
    expect(followCell(cells, [['', ''], ...cells], at)).toEqual({ r: 2, c: 1 });
    expect(followCell(cells, [cells[1]!, cells[0]!], at)).toEqual({ r: 0, c: 1 });
    expect(
      followCell(
        cells,
        cells.map((row) => ['', ...row]),
        at,
      ),
    ).toEqual({ r: 1, c: 2 });
    expect(
      followCell(
        cells,
        cells.map((row) => [...row].reverse()),
        at,
      ),
    ).toEqual({ r: 1, c: 0 });
    expect(followCell(cells, [cells[0]!], at)).toBeNull();
    expect(
      followCell(
        cells,
        cells.map((row) => row.slice(0, 1)),
        at,
      ),
    ).toBeNull();
  });

  it('stays put when words change, or when rows and columns both do', () => {
    expect(followCell(cells, [['A', 'b'], cells[1]!], at)).toEqual(at);
    expect(followCell(cells, [cells[0]!, ['c', 'D']], at)).toEqual(at);
    expect(
      followCell(
        cells,
        [...cells, []].map((row) => [...row, '']),
        at,
      ),
    ).toEqual(at);
    expect(followCell(cells, [['a']], at)).toBeNull();
  });
});
