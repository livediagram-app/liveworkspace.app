import { describe, expect, it } from 'vitest';
import { createShape, type Element, type ShapeElement } from '@livehuddle/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { alignedSpace, clampToFloors, spaceAlignMemberCount } from './space-align';
import { modelExtent } from './space-3d/room-clamp';

// docs/specs/008-canvas/canvas-and-palette.md "Align and Distribute".
const at = (kind: string, id: string, x: number, y: number, more: Partial<ShapeElement> = {}) =>
  ({ ...createShape(kind as ShapeElement['shape'], x, y), id, x, y, ...more }) as ShapeElement;
const room = (id: string, x: number, y: number, width: number, height: number) =>
  at('room', id, x, y, { width, height, roomDoor: 'none' });
const find = (els: Element[], id: string) => els.find((e) => e.id === id) as ShapeElement;
const ids = (...list: string[]) => new Set(list);
const NONE = new Set<string>();

describe('alignedSpace', () => {
  it('lines pieces on the Space floor up on the selection box, where the floor has no edge', () => {
    const a = at('plant', 'a', -900, 0);
    const b = at('plant', 'b', 400, 300);
    const out = alignedSpace([a, b], ids('a', 'b'), { kind: 'align', edge: 'top' }, NONE);
    expect(find(out.elements, 'b').y).toBe(0);
    expect(find(out.elements, 'a')).toBe(a);
    expect([...out.movedIds]).toEqual(['b']);
  });

  it('moves a Room with its Door, its Window and what stands in it, each by the same move', () => {
    const r = room('r', 0, 0, 600, 400);
    const door = at('door', 'door', 252, 383);
    const desk = at('desk', 'desk', 200, 150);
    const other = room('o', 0, 800, 400, 300);
    const els = [r, door, desk, other];
    const out = alignedSpace(els, ids('r', 'o'), { kind: 'align', edge: 'right' }, NONE);
    // The box's right edge is the wider room's: the narrow one moves 200 right, alone.
    expect(find(out.elements, 'o').x).toBe(200);
    expect(find(out.elements, 'r')).toBe(r);
    const left = alignedSpace(els, ids('r', 'o'), { kind: 'align', edge: 'bottom' }, NONE);
    const dy = 1100 - 400;
    expect(find(left.elements, 'r').y).toBe(dy);
    expect(find(left.elements, 'door').y).toBe(383 + dy);
    expect(find(left.elements, 'desk').y).toBe(150 + dy);
    expect(find(left.elements, 'door').x).toBe(252);
    expect([...left.movedIds].sort()).toEqual(['desk', 'door', 'r']);
  });

  it('leaves a selected Door or Window on its wall, out of the box', () => {
    const r = room('r', 0, 0, 600, 400);
    const door = at('door', 'door', 252, 383);
    const a = at('plant', 'a', 1000, 0);
    const b = at('plant', 'b', 1200, 100);
    const out = alignedSpace(
      [r, door, a, b],
      ids('door', 'a', 'b'),
      { kind: 'align', edge: 'left' },
      NONE,
    );
    expect(find(out.elements, 'door')).toBe(door);
    // Lined up on the plants' box, not pulled to the door's.
    expect(find(out.elements, 'b').x).toBe(1000);
  });

  it('carries a selected piece with its selected Room rather than lining it up on its own', () => {
    const r = room('r', 0, 0, 600, 400);
    const desk = at('desk', 'desk', 400, 150);
    const other = room('o', 0, 800, 300, 300);
    const out = alignedSpace(
      [r, desk, other],
      ids('r', 'desk', 'o'),
      { kind: 'align', edge: 'left' },
      NONE,
    );
    // The desk's own left (400) would have set nothing, and it keeps its place in its room.
    expect(out.elements).toEqual([r, desk, other]);
    expect(out.movedIds.size).toBe(0);
  });

  it('lets the larger of two rooms over each other carry the smaller', () => {
    const big = room('big', 0, 0, 600, 400);
    const small = room('small', 150, 100, 300, 200);
    const far = room('far', 1000, 0, 200, 200);
    const out = alignedSpace(
      [big, small, far],
      ids('big', 'small', 'far'),
      { kind: 'align', edge: 'right' },
      NONE,
    );
    expect(find(out.elements, 'big').x).toBe(600);
    expect(find(out.elements, 'small').x).toBe(750);
    expect(find(out.elements, 'far')).toBe(far);
  });

  it('keeps a piece of furniture inside the Room it stands in, clamped at the wall', () => {
    const r = room('r', 0, 0, 600, 400);
    const desk = at('desk', 'desk', 100, 150);
    const plant = at('plant', 'plant', 2000, 0);
    const out = alignedSpace(
      [r, desk, plant],
      ids('desk', 'plant'),
      { kind: 'align', edge: 'right' },
      NONE,
    );
    // Inner faces: x 10 to 590.
    expect(modelExtent(find(out.elements, 'desk')).x1).toBeCloseTo(590, 5);
    expect(find(out.elements, 'plant')).toBe(plant);
  });

  it('keeps a Room standing inside a larger Room inside it, its Door going with it', () => {
    const hall = room('hall', 0, 0, 1000, 800);
    const inner = room('inner', 100, 100, 300, 200);
    const door = at('door', 'door', 202, 283);
    const sign = at('plant', 'p', 3000, 500);
    const out = alignedSpace(
      [hall, inner, door, sign],
      ids('inner', 'p'),
      { kind: 'align', edge: 'right' },
      NONE,
    );
    const moved = find(out.elements, 'inner');
    // The hall's right wall's inner face is at 990: the inner room's box stops there.
    expect(moved.x + moved.width).toBeCloseTo(990, 5);
    expect(find(out.elements, 'door').x - moved.x).toBeCloseTo(102, 5);
  });

  it('refuses a move the floor clamps back to where it stood', () => {
    const r = room('r', 0, 0, 600, 400);
    const desk = at('desk', 'desk', 100, 150);
    const flush = { ...desk, x: desk.x + 590 - modelExtent(desk).x1 };
    const plant = at('plant', 'plant', 2000, 0);
    const els = [r, flush, plant];
    const out = alignedSpace(els, ids('desk', 'plant'), { kind: 'align', edge: 'right' }, NONE);
    expect(out.elements).toBe(els);
    expect(out.movedIds.size).toBe(0);
  });

  it('holds a piece another person holds: it anchors the box and is never carried', () => {
    const a = at('plant', 'a', 0, 0);
    const held = at('plant', 'h', 500, 300);
    const out = alignedSpace([a, held], ids('a', 'h'), { kind: 'align', edge: 'left' }, ids('h'));
    expect(find(out.elements, 'a')).toBe(a);
    expect(find(out.elements, 'h')).toBe(held);
    const r = room('r', 0, 0, 600, 400);
    const desk = at('desk', 'desk', 200, 150);
    const other = room('o', 0, 800, 400, 300);
    const moved = alignedSpace(
      [r, desk, other],
      ids('r', 'o'),
      { kind: 'align', edge: 'bottom' },
      ids('desk'),
    );
    expect(find(moved.elements, 'r').y).toBe(700);
    expect(find(moved.elements, 'desk')).toBe(desk);
  });

  it('spreads three Rooms with even gaps, each carrying its own Door', () => {
    const a = room('a', 0, 0, 200, 200);
    const b = room('b', 300, 0, 200, 200);
    const c = room('c', 1000, 0, 200, 200);
    const door = at('door', 'door', 352, 183);
    const out = alignedSpace(
      [a, b, c, door],
      ids('a', 'b', 'c'),
      { kind: 'distribute', axis: 'horizontal' },
      NONE,
    );
    expect(find(out.elements, 'b').x).toBe(500);
    expect(find(out.elements, 'door').x).toBe(552);
  });

  it('leaves the board as it is when everything is already in line', () => {
    const els = [at('plant', 'a', 0, 0), at('plant', 'b', 0, 300)];
    const out = alignedSpace(els, ids('a', 'b'), { kind: 'align', edge: 'left' }, NONE);
    expect(out.elements).toBe(els);
  });

  it('aligns a hundred rooms with their furniture inside a CPU budget', () => {
    const els: Element[] = [];
    const picked = new Set<string>();
    for (let i = 0; i < 100; i++) {
      els.push(room(`r${i}`, (i % 10) * 700, Math.floor(i / 10) * 500 + (i % 3) * 7, 600, 400));
      for (let k = 0; k < 4; k++)
        els.push(
          at('desk', `d${i}-${k}`, (i % 10) * 700 + 60 + k * 120, Math.floor(i / 10) * 500 + 150),
        );
      picked.add(`r${i}`);
    }
    const ms = cpuMsOf(() => alignedSpace(els, picked, { kind: 'align', edge: 'top' }, NONE));
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });
});

describe('clampToFloors', () => {
  it('leaves a member wider than its floor unclamped on that axis', () => {
    const r = room('r', 0, 0, 600, 400);
    const wide = room('w', 100, 150, 900, 40);
    const moves = new Map([['w', { dx: 50, dy: 0 }]]);
    // The wide piece's middle (550, 170) is on the floor, but it is wider than the floor.
    expect(clampToFloors([r, wide], moves, ids('w')).get('w')).toEqual({ dx: 50, dy: 0 });
  });

  it('reads no floor from a room that moves with the member', () => {
    const r = room('r', 0, 0, 600, 400);
    const desk = at('desk', 'desk', 100, 150);
    const moves = new Map([['desk', { dx: 5000, dy: 0 }]]);
    expect(clampToFloors([r, desk], moves, ids('desk', 'r')).get('desk')).toEqual({
      dx: 5000,
      dy: 0,
    });
  });
});

describe('spaceAlignMemberCount', () => {
  it('counts the pieces that move on their own: no Door, nothing that rides with a selected Room', () => {
    const r = room('r', 0, 0, 600, 400);
    const door = at('door', 'door', 252, 383);
    const desk = at('desk', 'desk', 200, 150);
    const o = room('o', 0, 800, 400, 300);
    const plant = at('plant', 'plant', 1200, 0);
    const els = [r, door, desk, o, plant];
    expect(spaceAlignMemberCount(els, ids('r', 'o', 'plant'))).toBe(3);
    expect(spaceAlignMemberCount(els, ids('r', 'o', 'door'))).toBe(2);
    expect(spaceAlignMemberCount(els, ids('r', 'o', 'desk'))).toBe(2);
    expect(spaceAlignMemberCount(els, ids('desk', 'o', 'plant'))).toBe(3);
    expect(spaceAlignMemberCount(els, ids('door'))).toBe(1);
  });
});
