import { describe, expect, it, vi } from 'vitest';
import { FIELDS_TOGETHER, mergeEdits, peerChange, withPeerChange } from './peer-change';
import type { OpElement } from './element-ops';

// liveworkspace/docs/specs/011-workbench/undo-with-others.md.

type El = OpElement & Record<string, unknown>;
const box = (more: object = {}): El => ({
  id: 'a',
  type: 'shape',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  ...more,
});
const table = (more: object = {}): El => box({ type: 'table', cells: [['a', 'b']], ...more });
function put(mine: El, before: El, after: El, quiet: string[] = [], named: string[] = []) {
  const leave = vi.fn();
  const out = withPeerChange(mine, peerChange(before, after, quiet, named)!, leave);
  return { out, left: leave.mock.calls.map(([what]) => what as string) };
}

describe('peerChange and withPeerChange', () => {
  it('puts each field in one group at most', () => {
    const all = FIELDS_TOGETHER.flat();
    expect(new Set(all).size).toBe(all.length);
  });

  it('changes only the fields they changed, set or cleared', () => {
    const { out, left } = put(
      box({ label: 'was', opacity: 1 }),
      box({ x: 5, label: 'was', opacity: 1 }),
      box({ x: 5, label: 'theirs' }),
    );
    expect(out).toEqual(box({ label: 'theirs' }));
    expect(left).toEqual([]);
  });

  it('hands the same element back when it holds the change already', () => {
    const mine = box({ label: 'theirs' });
    expect(put(mine, box({ label: 'x' }), box({ label: 'theirs' })).out).toBe(mine);
    const t = table();
    expect(put(t, table({ cells: [['m', 'b']] }), table({ cells: [['m', 'b']] })).out).toBe(t);
  });

  it('tells of a field both changed, and takes a group whole', () => {
    expect(put(box(), box({ x: 5, width: 20 }), box({ x: 7, width: 20 }))).toEqual({
      out: box({ x: 7, width: 20 }),
      left: ['x'],
    });
    const arrow = (more: object): El => ({ id: 'a', type: 'arrow', from: 1, to: 2, ...more });
    expect(put(arrow({}), arrow({ to: 3 }), arrow({ to: 3, curvePoints: [1] })).out).toEqual(
      arrow({ to: 3, curvePoints: [1] }),
    );
  });

  it('says nothing of a field everyone writes', () => {
    const at = (round: string) => box({ collabRound: round });
    expect(put(at('0'), at('1'), at('2'), ['collabRound'])).toEqual({ out: at('2'), left: [] });
  });

  it("lets go of a look's name when they changed one of its colours", () => {
    const { out, left } = put(
      box({ strokeColor: 'a', fillColor: 'a', colorPreset: 'bold' }),
      box({ strokeColor: 'mine', fillColor: 'a' }),
      box({ strokeColor: 'mine', fillColor: 'theirs' }),
    );
    expect(out).toEqual(box({ strokeColor: 'a', fillColor: 'theirs' }));
    expect(left).toEqual([]);
    expect(
      put(box(), box({ fillColor: 'a' }), box({ fillColor: 'b', colorPreset: 'soft' })).out,
    ).toMatchObject({ fillColor: 'b', colorPreset: 'soft' });
  });

  it('sets a field the op names even where nobody saw it change', () => {
    expect(put(box({ label: 'mine' }), box(), box(), [], ['label'])).toEqual({
      out: box(),
      left: ['label'],
    });
  });

  it('takes another kind of element whole', () => {
    expect(peerChange(box(), box({ type: 'text' }))).toBeNull();
    expect(put(box({ type: 'text' }), box(), box({ x: 1 })).out).toEqual(box({ x: 1 }));
  });

  it('changes a table by its cells, its growth on top of its own height', () => {
    const { out, left } = put(
      table({ height: 10 }),
      table({ height: 30, cells: [['mine', 'b']] }),
      table({ height: 45, cells: [['mine', 'B']] }),
    );
    expect(out).toEqual(table({ height: 25, cells: [['a', 'B']] }));
    expect(left).toEqual([]);
  });

  it('takes the box of a table they moved or shrank whole', () => {
    const before = table({ height: 30 });
    expect(put(table(), before, table({ height: 20 }))).toMatchObject({
      out: { height: 20 },
      left: ['x'],
    });
    expect(put(table(), before, table({ height: 40, x: 5 })).out).toMatchObject({
      height: 40,
      x: 5,
    });
  });

  it('leaves a table kept without cells to its fields', () => {
    const bare = (more: object = {}): El => box({ type: 'table', ...more });
    expect(put(bare(), bare({ x: 1 }), bare({ x: 1, label: 'l' })).out).toEqual(
      bare({ label: 'l' }),
    );
    expect(put(bare(), table(), table({ cells: [['a', 'B']] })).out).toEqual(bare());
  });
});

describe('mergeEdits: an element two people changed since the copy both had', () => {
  const el = (type: string, more: object): El => ({ id: 'a', type, ...more });
  const grid = (cells: string[][], more: object = {}) =>
    el('table', { cells, height: 100, ...more });
  const both = (
    was: El,
    mine: El,
    theirs: El,
    keep: 'mine' | 'theirs' = 'mine',
    by: { live?: string[]; apart?: string[] } = {},
  ) => {
    const left: [string, unknown][] = [];
    const out = mergeEdits(was, mine, theirs, { keep, ...by }, (what, v) => left.push([what, v]));
    return { out, left };
  };

  it('keeps the cells each typed, and the height each grew it by, whoever stands', () => {
    const was = grid([['', '']]);
    const mine = grid([['mine', '']], { height: 120 });
    const theirs = grid([['', 'theirs']], { height: 110, fillColor: 'red' });
    for (const keep of ['mine', 'theirs'] as const)
      expect(both(was, mine, theirs, keep)).toEqual({
        out: grid([['mine', 'theirs']], { height: 130, fillColor: 'red' }),
        left: [],
      });
  });

  it('follows a row they added above the one I typed in', () => {
    const was = grid([['h'], ['a'], ['']]);
    const mine = grid([['h'], ['a'], ['mine']]);
    const theirs = grid([['h'], ['new'], ['a'], ['']]);
    expect(both(was, mine, theirs).out).toEqual(grid([['h'], ['new'], ['a'], ['mine']]));
  });

  it('gives the same cell to the side kept, and tells only of mine given up', () => {
    const [was, mine, theirs] = [grid([['']]), grid([['mine']]), grid([['theirs']])];
    expect(both(was, mine, theirs)).toEqual({ out: mine, left: [] });
    expect(both(was, mine, theirs, 'theirs')).toEqual({
      out: theirs,
      left: [['cell:0:0', 'mine']],
    });
  });

  it('takes a field changed on one side only from that side', () => {
    const was = el('shape', { x: 0, label: 'a' });
    const [mine, theirs] = [el('shape', { x: 5, label: 'a' }), el('shape', { x: 0, label: 'b' })];
    for (const keep of ['mine', 'theirs'] as const)
      expect(both(was, mine, theirs, keep).out).toEqual(el('shape', { x: 5, label: 'b' }));
  });

  it('leaves live fields theirs when both wrote them, and never touches the ones apart', () => {
    const was = el('shape', { notes: 0, mark: 0, x: 0 });
    const mine = el('shape', { notes: 1, mark: 1, x: 1 });
    const by = { live: ['notes'], apart: ['mark'] };
    const theirs = el('shape', { notes: 2, mark: 2, x: 0 });
    expect(both(was, mine, theirs, 'mine', by).out).toEqual(
      el('shape', { notes: 2, mark: 2, x: 1 }),
    );
    expect(both(was, mine, el('shape', { notes: 0, mark: 2, x: 0 }), 'mine', by).out).toEqual(
      el('shape', { notes: 1, mark: 2, x: 1 }),
    );
    expect(both(was, mine, theirs, 'theirs', by).out).toEqual(
      el('shape', { notes: 2, mark: 1, x: 1 }),
    );
  });

  it('takes an element made another kind whole', () => {
    const [was, other] = [el('shape', { x: 0 }), el('text', { x: 0 })];
    const mine = el('shape', { x: 1 });
    expect(both(was, mine, other)).toEqual({ out: other, left: [['type', mine]] });
    expect(both(was, other, mine)).toEqual({ out: other, left: [] });
    expect(both(was, other, mine, 'theirs')).toEqual({ out: mine, left: [['type', other]] });
  });
});
