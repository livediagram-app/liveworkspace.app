import { describe, expect, it, vi } from 'vitest';
import { createElementOps, type RoomElementOp } from '@liveworkspace/element-model/element-ops';
import { createPeerElementOps } from './peer-element-ops';

// liveworkspace/docs/specs/011-workbench/undo-with-others.md.

type El = { id: string; type: string } & Record<string, unknown>;
const el = (id: string, more: object = {}): El => ({ id, type: 'shape', x: 0, ...more });
const { applyElementOps, applyRoomElementOp } = createElementOps<El>();
// `ticks` travels on its own, so the local copy of it stands.
const ops = createPeerElementOps<El>({
  merge: (local, incoming) => ({ ...incoming, ticks: local.ticks }),
  applyAll: applyElementOps,
  applyOne: applyRoomElementOp,
  live: ['ticks', 'thread'],
});
const update = (element: El): RoomElementOp<El> => ({ kind: 'update', element });

describe('changedBy and onSnapshot', () => {
  it('puts only what an update changed onto an older copy, telling of what both changed', () => {
    const base = [el('a', { x: 5, label: 'mine' })];
    const changed = ops.changedBy([update(el('a', { x: 5, label: 'theirs', fill: 'red' }))], base)!;
    const leave = vi.fn();
    expect(ops.onSnapshot([el('a', { label: 'was' })], changed, leave)).toEqual([
      el('a', { label: 'theirs', fill: 'red' }),
    ]);
    expect(leave).toHaveBeenCalledExactlyOnceWith(
      (changed[0] as { change: object }).change,
      'label',
      ['was', undefined],
    );
    expect(ops.onSnapshot([el('a')], changed)[0]).toMatchObject({ x: 0, label: 'theirs' });
  });

  it('follows one element through several ops, an add, a removal and a reorder', () => {
    const base = [el('a', { x: 5 }), el('b'), el('c')];
    const changed = ops.changedBy(
      [
        update(el('a', { x: 5, label: 'one' })),
        update(el('a', { x: 5, label: 'two' })),
        { kind: 'patch', id: 'a', set: { fill: 'red' }, clear: ['gone'] },
        { kind: 'remove', id: 'b' },
        { kind: 'add', element: el('n'), at: 0 },
        update(el('n', { label: 'new' })),
        { kind: 'reorder', ids: ['c', 'a', 'n'] },
      ],
      base,
    )!;
    const out = ops.onSnapshot([el('a', { gone: 1 }), el('b'), el('c')], changed);
    expect(out.map((e) => e.id)).toEqual(['c', 'a', 'n']);
    expect(out[1]).toMatchObject({ x: 0, label: 'two', fill: 'red' });
    expect(out[1]!.gone).toBeUndefined();
    expect(out[2]!.label).toBe('new');
  });

  it('sets the fields a patch names', () => {
    const changed = ops.changedBy(
      [{ kind: 'patch', id: 'a', set: { x: 9 } }],
      [el('a', { x: 5 })],
    )!;
    expect(ops.onSnapshot([el('a', { label: 'was' })], changed)).toEqual([
      el('a', { x: 9, label: 'was' }),
    ]);
  });

  it('removes and reorders alone too', () => {
    const one = (op: RoomElementOp<El>) =>
      ops.onSnapshot([el('a'), el('b')], ops.changedBy([op], undefined)!).map((e) => e.id);
    expect(one({ kind: 'remove', id: 'a' })).toEqual(['b']);
    expect(one({ kind: 'reorder', ids: ['b', 'a'] })).toEqual(['b', 'a']);
  });

  it('takes an update whole where nobody knows what it changed, and no patch then', () => {
    const whole = ops.changedBy([update(el('a', { x: 9 }))], undefined)!;
    expect(ops.onSnapshot([el('a', { label: 'mine' })], whole)[0]!.label).toBeUndefined();
    const two = ops.changedBy([update(el('a', { x: 9 })), update(el('a', { x: 8 }))], undefined)!;
    expect(ops.onSnapshot([el('a')], two)[0]!.x).toBe(8);
    expect(ops.changedBy([{ kind: 'patch', id: 'a', set: {} }], [el('b')])).toBeNull();
    const other = ops.changedBy([update({ ...el('a'), type: 'text' })], [el('a')])!;
    expect(ops.onSnapshot([el('a')], other)[0]!.type).toBe('text');
  });
});

describe('underSnapshot', () => {
  const tab = (...elements: El[]) => ({ id: 't', elements });

  it("puts their changes into an element the snapshot's own edits went back over", () => {
    const base = tab(el('a', { x: 5, label: 'was' }), el('b'), el('c'), el('d'));
    const snapshot = tab(
      el('a', { x: 0, label: 'was' }),
      { ...el('b') },
      el('c', { x: 3 }),
      el('k'),
    );
    const theirs = tab(
      el('a', { x: 5, label: 'theirs', thread: 1 }),
      el('b', { x: 9 }),
      { ...el('c'), type: 'text' },
      el('d'),
    );
    // As the tab went under: each element changed here put back whole.
    const rebased = tab(snapshot.elements[0]!, theirs.elements[1]!, snapshot.elements[2]!, el('d'));
    const leave = vi.fn();
    const [out] = ops.underSnapshot([rebased], [snapshot], [base], [theirs], leave);
    expect(out!.elements[0]).toEqual(el('a', { x: 0, label: 'theirs' }));
    expect(out!.elements.slice(1)).toEqual(rebased.elements.slice(1));
    expect(leave).not.toHaveBeenCalled();
    const mine = tab(el('a', { x: 5, label: 'mine' }));
    const [told] = ops.underSnapshot([mine], [mine], [base], [theirs], leave);
    expect(told!.elements[0]!.label).toBe('theirs');
    expect(leave).toHaveBeenCalledExactlyOnceWith(theirs.elements[0], 'label', ['mine', undefined]);
  });

  it('leaves a tab alone that one side does not have, or that says the same', () => {
    const t = tab(el('a', { x: 1 }));
    const none = () => {};
    expect(ops.underSnapshot([t], [], [t], [t], none)[0]).toBe(t);
    expect(ops.underSnapshot([t], [t], [], [t], none)[0]).toBe(t);
    expect(ops.underSnapshot([t], [t], [t], [], none)[0]).toBe(t);
    expect(ops.underSnapshot([t], [t], [t], [t], none)[0]).toBe(t);
    const was = tab(el('a'));
    expect(ops.underSnapshot([t], [t], [was], [was], none)[0]).toBe(t);
  });
});

describe('wholeTabs', () => {
  const table = (cells: string[][], more: object = {}) => ({
    ...el('t'),
    type: 'table',
    cells,
    ...more,
  });
  const tab = (element: El) => ({ id: 'tab', elements: [element] });
  // A tab as it goes under: each field the snapshot changed since `was` back whole.
  const over = (was: El, theirs: El) => (tabs: { id: string; elements: El[] }[]) =>
    tabs.map((t) => ({
      ...t,
      elements: t.elements.map((mine) => ({
        ...theirs,
        ...Object.fromEntries(
          Object.entries(mine).filter(([f, v]) => JSON.stringify(v) !== JSON.stringify(was[f])),
        ),
      })),
    }));
  const under = (mine: El, was: El, theirs: El) => {
    const op = ops.wholeTabs(over(was, theirs), [tab(was)], [tab(theirs)]);
    return op.onSnapshot([tab(mine)], () => {})[0]!.elements[0]!;
  };

  it('puts a row they added into a table whose looks alone I changed, once', () => {
    const was = table([['a'], ['b']], { cellStyles: [[{ bold: true }], [null]] });
    const mine = table([['a'], ['b']], { cellStyles: [[null], [null]] });
    const theirs = table([['a'], ['n'], ['b']], { cellStyles: [[{ bold: true }], [null], [null]] });
    expect(under(mine, was, theirs)).toMatchObject({
      cells: [['a'], ['n'], ['b']],
      cellStyles: [[null], [null], [null]],
    });
    expect(under(table([['a'], ['b']]), was, theirs)).toMatchObject({ cells: theirs.cells });
  });

  it('adds what their words grew a table by once', () => {
    const was = table([['mine']], { height: 50 });
    const theirs = table([['mine', 'theirs']], { height: 80 });
    expect(under(table([['']], { height: 50 }), was, theirs).height).toBe(80);
    expect(under(table([['']], { height: 40 }), was, theirs).height).toBe(70);
  });

  it('shows on screen what it was given to show', () => {
    const t = tab(el('a'));
    expect(ops.wholeTabs(() => [t], [], [])([])).toEqual([t]);
  });
});
