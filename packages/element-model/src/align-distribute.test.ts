import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  alignCarriedMoves,
  alignMoves,
  alignUnits,
  applyAlignMoves,
  distributeMoves,
  unitsBox,
  type AlignEdge,
} from './align-distribute';
import type { Element } from './element';

const box = (id: string, x: number, y: number, w = 100, h = 100, extra = {}): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: w,
  height: h,
  ...extra,
});

const NONE = new Set<string>();
const all = (els: Element[]) => new Set(els.map((e) => e.id));
const at = (els: Element[], id: string) => els.find((e) => e.id === id) as { x: number; y: number };

function align(els: Element[], edge: AlignEdge, held: ReadonlySet<string> = NONE) {
  const units = alignUnits(els, all(els), held);
  return applyAlignMoves(els, alignMoves(units, edge), held);
}

describe('alignMoves', () => {
  const els = [box('a', 0, 0, 100, 50), box('b', 200, 100, 50, 100)];

  it.each([
    ['left', { a: [0, 0], b: [0, 100] }],
    ['centre', { a: [75, 0], b: [100, 100] }],
    ['right', { a: [150, 0], b: [200, 100] }],
    ['top', { a: [0, 0], b: [200, 0] }],
    ['middle', { a: [0, 75], b: [200, 50] }],
    ['bottom', { a: [0, 150], b: [200, 100] }],
  ] as const)('%s lines the members up on the selection box', (edge, want) => {
    const out = align(els, edge);
    expect([at(out, 'a').x, at(out, 'a').y]).toEqual(want.a);
    expect([at(out, 'b').x, at(out, 'b').y]).toEqual(want.b);
  });

  it('needs two units without a target, and one with', () => {
    const one = [box('a', 10, 10)];
    expect(alignMoves(alignUnits(one, all(one), NONE), 'left').size).toBe(0);
    const page = { x: 0, y: 0, width: 400, height: 300 };
    const moves = alignMoves(alignUnits(one, all(one), NONE), 'centre', page);
    expect(moves.get('a')).toEqual({ dx: 140, dy: 0 });
    expect(alignMoves(alignUnits(one, all(one), NONE), 'bottom', page).get('a')).toEqual({
      dx: 0,
      dy: 190,
    });
  });

  it('leaves a member already in place out, and returns the board itself when nothing moves', () => {
    const lined = [box('a', 0, 0), box('b', 0, 200)];
    expect(alignMoves(alignUnits(lined, all(lined), NONE), 'left').size).toBe(0);
    expect(align(lined, 'left')).toBe(lined);
  });

  it('keeps a held member still while its box still counts', () => {
    const out = align(els, 'right', new Set(['a']));
    expect(at(out, 'a').x).toBe(0);
    expect(at(out, 'b').x).toBe(200);
    const left = align(els, 'left', new Set(['a']));
    expect(at(left, 'b').x).toBe(0);
  });

  it('aligns a turned element by the box round its drawn corners', () => {
    const turned = [box('a', 0, 0), box('t', 300, 0, 100, 100, { rotation: 45 })];
    const out = align(turned, 'left');
    const half = Math.SQRT2 * 50;
    // Its drawn box starts at the centre less half the diagonal.
    expect(at(out, 't').x + 50 - half).toBeCloseTo(0, 6);
  });

  it('aligns a free arrow by its ends, and leaves a pinned one to follow', () => {
    const free: Element = {
      id: 'f',
      type: 'arrow',
      from: { kind: 'free', x: 300, y: 0 },
      to: { kind: 'free', x: 400, y: 50 },
    };
    const pinned: Element = {
      id: 'p',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
      to: { kind: 'free', x: 500, y: 500 },
    };
    const board = [box('a', 0, 0), free, pinned];
    const units = alignUnits(board, all(board), NONE);
    expect(units.map((u) => u.id)).toEqual(['a', 'f']);
    const out = applyAlignMoves(board, alignMoves(units, 'left'), NONE);
    const moved = out.find((e) => e.id === 'f') as Extract<Element, { type: 'arrow' }>;
    expect(moved.from).toEqual({ kind: 'free', x: 0, y: 0 });
    expect(moved.to).toEqual({ kind: 'free', x: 100, y: 50 });
    expect(out.find((e) => e.id === 'p')).toBe(pinned);
  });
});

describe('alignUnits', () => {
  it('moves a frame with what it holds, and leaves a selected child to its frame', () => {
    const board = [
      box('frame', 100, 0, 300, 300, { shape: 'frame' }),
      box('child', 150, 50, 50, 50),
      box('other', 0, 400),
    ];
    const units = alignUnits(board, all(board), NONE);
    expect(units.map((u) => u.id)).toEqual(['frame', 'other']);
    const out = applyAlignMoves(board, alignMoves(units, 'left'), NONE);
    expect(at(out, 'frame').x).toBe(0);
    expect(at(out, 'child').x).toBe(50);
  });

  it('never carries a held element a frame holds', () => {
    const board = [
      box('frame', 100, 0, 300, 300, { shape: 'frame' }),
      box('pinned', 150, 50, 50, 50),
      box('other', 0, 400),
    ];
    const held = new Set(['pinned']);
    const moves = alignMoves(alignUnits(board, new Set(['frame', 'other']), held), 'left');
    const carried = alignCarriedMoves(board, moves, held);
    expect([...carried.keys()]).toEqual(['frame']);
    expect(at(applyAlignMoves(board, moves, held), 'pinned').x).toBe(150);
  });

  it('carries a badge with its host, and holds one whose host is not selected', () => {
    const badge = (id: string, host: string, x: number) =>
      box(id, x, 0, 20, 20, { shape: 'badge', attachedTo: host });
    const board = [
      box('a', 100, 0),
      badge('ba', 'a', 190),
      box('b', 0, 300),
      badge('bc', 'c', 500),
      box('c', 480, 0),
    ];
    const units = alignUnits(board, new Set(['a', 'ba', 'b', 'bc']), NONE);
    expect(units.map((u) => [u.id, u.held])).toEqual([
      ['a', false],
      ['b', false],
      ['bc', true],
    ]);
    const out = applyAlignMoves(board, alignMoves(units, 'left'), NONE);
    expect(at(out, 'a').x).toBe(0);
    expect(at(out, 'ba').x).toBe(90);
    expect(at(out, 'bc').x).toBe(500);
  });

  it('is empty with nothing selected', () => {
    expect(alignUnits([box('a', 0, 0)], NONE, NONE)).toEqual([]);
    expect(unitsBox([])).toBeNull();
  });
});

describe('distributeMoves', () => {
  it('spreads the members so the gaps between their edges are equal', () => {
    const board = [box('a', 0, 0, 100), box('b', 130, 0, 50), box('c', 400, 0, 100)];
    const moves = distributeMoves(alignUnits(board, all(board), NONE), 'horizontal');
    // Span 500, filled 250: two gaps of 125.
    expect(moves.get('b')).toEqual({ dx: 95, dy: 0 });
    expect(moves.has('a')).toBe(false);
    expect(moves.has('c')).toBe(false);
  });

  it('orders by centre and spreads vertically', () => {
    const board = [box('c', 0, 600, 50, 100), box('a', 0, 0, 50, 100), box('b', 0, 150, 50, 200)];
    const out = applyAlignMoves(
      board,
      distributeMoves(alignUnits(board, all(board), NONE), 'vertical'),
      NONE,
    );
    // Span 700, filled 400: gaps of 150.
    expect(at(out, 'b').y).toBe(250);
  });

  it('needs three members that may move, and leaves a held one out', () => {
    const board = [box('a', 0, 0), box('b', 120, 0), box('c', 400, 0), box('d', 1000, 0)];
    expect(
      distributeMoves(alignUnits(board.slice(0, 2), all(board), NONE), 'horizontal').size,
    ).toBe(0);
    const held = new Set(['d']);
    const moves = distributeMoves(alignUnits(board, all(board), held), 'horizontal');
    // a..c only: span 500, filled 300, gaps of 100.
    expect(moves.get('b')).toEqual({ dx: 80, dy: 0 });
    expect(moves.has('d')).toBe(false);
  });

  it('leaves evenly spaced members where they are', () => {
    const board = [box('a', 0, 0), box('b', 200, 0), box('c', 400, 0)];
    expect(distributeMoves(alignUnits(board, all(board), NONE), 'horizontal').size).toBe(0);
  });

  it('aligns and distributes a thousand members inside a frame budget', () => {
    const board = Array.from({ length: 1000 }, (_, i) => box(`e${i}`, (i * 37) % 900, i * 3));
    const ids = all(board);
    const ms = cpuLeastMsOf(() => {
      const units = alignUnits(board, ids, NONE);
      applyAlignMoves(board, alignMoves(units, 'centre'), NONE);
      applyAlignMoves(board, distributeMoves(units, 'vertical'), NONE);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(60));
  });
});
