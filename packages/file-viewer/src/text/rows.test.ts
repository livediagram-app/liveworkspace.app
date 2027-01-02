import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import {
  BLOCK_ROWS,
  ROW_CHARS,
  blockAt,
  blockTops,
  blocksIn,
  guessBlock,
  piecesOf,
  rowOf,
  rowsOf,
} from './rows';

const lines = (text: string) => {
  const rows = rowsOf(text);
  return [...rows.start].map((from, i) => [rows.line[i], text.slice(from, rows.end[i])]);
};

describe('a text’s rows', () => {
  it('numbers each line, an empty one too, and none after the last line’s end', () => {
    expect(lines('a\n\nb\n')).toEqual([
      [1, 'a'],
      [2, ''],
      [3, 'b'],
    ]);
    expect(lines('')).toEqual([[1, '']]);
    expect(lines('\n')).toEqual([[1, '']]);
  });

  it('goes on in the next row past the most one holds, never inside a character', () => {
    const long = `${'x'.repeat(ROW_CHARS - 1)}😀${'y'.repeat(10)}`;
    const rows = lines(`${long}\nz`);
    expect(rows.map((r) => r[0])).toEqual([1, 0, 2]);
    expect(rows[1]![1]).toBe(`😀${'y'.repeat(10)}`);
    expect(rowsOf(long).lines).toBe(1);
  });

  it('finds the row of a place', () => {
    const rows = rowsOf('ab\ncd\nef');
    expect([0, 1, 3, 4, 7].map((at) => rowOf(rows, at))).toEqual([0, 0, 1, 1, 2]);
  });

  it('guesses a block’s height from its lines’ lengths', () => {
    const rows = rowsOf(`${'x'.repeat(25)}\ny`);
    expect(guessBlock(rows, 0, 10, 20)).toBe(80);
    expect(guessBlock(rows, 0, Infinity, 20)).toBe(40);
    expect(blocksIn(rowsOf('a\n'.repeat(BLOCK_ROWS + 1)))).toBe(2);
  });

  it('places blocks one under another, and finds the one at a height', () => {
    const tops = blockTops(3, (b) => (b + 1) * 10);
    expect([...tops]).toEqual([0, 10, 30, 60]);
    expect([-5, 0, 10, 29, 1e6].map((y) => blockAt(tops, y))).toEqual([0, 0, 1, 1, 2]);
    expect(
      blockAt(
        blockTops(0, () => 0),
        5,
      ),
    ).toBe(0);
  });

  it('cuts a row where a colour or a match starts and ends', () => {
    const text = 'let wall = "damp wall"';
    const colours = Uint32Array.from([0, 3, 4, 11, 22, 2]);
    const marks = [
      { from: 4, to: 8, match: 0 },
      { from: 17, to: 21, match: 1 },
    ];
    expect(piecesOf(text, 0, text.length, colours, marks)).toEqual([
      { text: 'let', colour: 4, match: -1 },
      { text: ' ', colour: 0, match: -1 },
      { text: 'wall', colour: 0, match: 0 },
      { text: ' = ', colour: 0, match: -1 },
      { text: '"damp ', colour: 2, match: -1 },
      { text: 'wall', colour: 2, match: 1 },
      { text: '"', colour: 2, match: -1 },
    ]);
    expect(piecesOf(text, 5, 7, colours, marks)).toEqual([{ text: 'al', colour: 0, match: 0 }]);
    expect(piecesOf(text, 3, 3, colours, marks)).toEqual([]);
  });

  it('cuts a megabyte of line ends within a moment', () => {
    const text = '\n'.repeat(1024 * 1024);
    expect(cpuMsOf(() => rowsOf(text))).toBeLessThan(cpuBudgetMs(900));
  });
});
