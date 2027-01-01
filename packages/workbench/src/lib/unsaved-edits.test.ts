import { describe, expect, it, vi } from 'vitest';
import type { Side } from './away-edits';
import { takeMine } from './resync-shared-fields';
import { byOps, createUnsavedEdits, rebaseRecord } from './unsaved-edits';

// Each product's docs/specs/012-collaboration/resync-without-reload.md "Fault 2" and realtime-conflict-resolution.md "Two
// people in one element".

type El = { id: string; type: string; [field: string]: unknown };
type Tab = { id: string; elements: El[]; [field: string]: unknown };
const el = (id: string, more: object = {}): El => ({ id, type: 'shape', x: 0, ...more });
const tab = (elements: El[], more: object = {}): Tab => ({ id: 't', elements, ...more });
const side = (keep: Side['keep']) => {
  const left: string[] = [];
  return { keep, left, leave: (what: string) => void left.push(what) };
};
const list = (t: Tab) => (t.things ?? {}) as Record<string, string>;
const edits = createUnsavedEdits<Tab, El>({
  live: ['notes'],
  shared: { notes: takeMine },
  rounds: { round: 'round', ofRound: [] },
  settle: (out) => ({ ...out, settled: true }),
  fields: {
    things: (theirs, mine, was, by) =>
      rebaseRecord(list(theirs), list(mine), list(was), (t, m) => `${t}+${m}`, by),
    sum: (theirs, mine, was) => Number(theirs.sum) + Number(mine.sum) - Number(was.sum),
  },
  byOp: { thing: 'things' },
  whole: ['sum'],
});

describe('rebase: the tab read again', () => {
  const was = tab([el('a'), el('b'), el('c')], { name: 'N', font: 'serif' });

  it('is the copy read when nothing here is unsaved, or nothing is known of it', () => {
    const read = tab([el('a', { x: 9 })]);
    expect(edits.rebase(read, was, was)).toBe(read);
    expect(edits.rebase(read, structuredClone(was), was)).toBe(read);
    expect(edits.rebase(read, was, undefined)).toBe(read);
  });

  it('puts what was changed, added, deleted and cleared here on it', () => {
    const mine = tab([el('a', { x: 5 }), el('c'), el('new')], { name: 'Mine' });
    const read = tab([el('a', { label: 'theirs' }), el('b'), el('c', { x: 7 })], {
      name: 'N',
      font: 'serif',
      theme: 'dark',
    });
    expect(edits.rebase(read, mine, was)).toEqual(
      tab([el('a', { x: 5, label: 'theirs', settled: true }), el('c', { x: 7 }), el('new')], {
        name: 'Mine',
        theme: 'dark',
      }),
    );
  });

  it('leaves theirs where both changed the same and the edits here are the older', () => {
    const mine = tab([el('a', { x: 5 }), el('b', { x: 5 })], { name: 'Mine', font: 'serif' });
    const read = tab([el('a', { x: 9 }), el('c', { x: 9 })], { name: 'Theirs', font: 'serif' });
    const by = side('theirs');
    expect(edits.rebase(read, mine, was, by)).toEqual(
      tab([el('a', { x: 9, settled: true }), el('c', { x: 9 })], { name: 'Theirs', font: 'serif' }),
    );
    expect(by.left).toEqual(['x', 'deleted', 'removed', 'name']);
    // The same change on both sides is no loss, and a deletion they left alone stands.
    const agreed = side('theirs');
    const same = tab([el('a'), el('b')], { name: 'Same', font: 'serif' });
    const readSame = tab([el('a'), el('b'), el('c')], { name: 'Same', font: 'serif' });
    expect(edits.rebase(readSame, same, was, agreed).elements).toHaveLength(2);
    expect(agreed.left).toEqual([]);
  });

  it('needs no rule of an editor: each element merged, each field whole', () => {
    const plain = createUnsavedEdits<Tab, El>({ live: [] });
    const mine = tab([el('a', { x: 5 })], { name: 'Mine' });
    const read = tab([el('a', { label: 'theirs' })], { name: 'N' });
    expect(plain.rebase(read, mine, tab([el('a')], { name: 'N' }))).toEqual(
      tab([el('a', { x: 5, label: 'theirs' })], { name: 'Mine' }),
    );
    // A field with a rule is put together by it.
    const sums = [3, 5, 1].map((sum) => tab([], { sum }));
    expect(edits.rebase(sums[1]!, sums[0]!, sums[2]).sum).toBe(7);
    expect(edits.rebase(sums[1]!, sums[0]!, sums[2], side('theirs')).sum).toBe(7);
  });

  it('takes an element they made another kind whole', () => {
    const by = side('mine');
    const other = el('a', { type: 'text' });
    const mine = tab([el('a', { x: 5 }), el('b'), el('c')], { name: 'N', font: 'serif' });
    expect(edits.rebase({ ...was, elements: [other] }, mine, was, by).elements).toEqual([other]);
    expect(by.left).toEqual(['type']);
  });
});

describe('wholeTab: a peer’s whole tab', () => {
  const was = tab([el('a')]);
  const op = (tabs: Tab[]) => tabs.map((t) => (t.id === 't' ? tab([el('a'), el('p')]) : t));

  it('keeps the edits here on that tab, and is the op alone with none', () => {
    const mine = [tab([el('a', { x: 5 })]), { ...was, id: 'u' }];
    expect(edits.wholeTab(mine, op(mine), [was], 't')[0]!.elements.map((e) => e.x)).toEqual([5, 0]);
    const applied = op([was]);
    expect(edits.wholeTab([was], applied, [was], 't')).toBe(applied);
    expect(edits.wholeTab(mine, applied, [], 't')).toBe(applied);
    expect(edits.wholeTab([], applied, [was], 't')).toBe(applied);
  });
});

describe('afterOp: a peer’s op', () => {
  const was = tab([el('a'), el('b')], { name: 'N' });
  const update = (element: El) => ({ kind: 'el', tabId: 't', op: { kind: 'update', element } });
  const putting = (element: El) => (tabs: Tab[]) =>
    tabs.map((t) => ({
      ...t,
      elements: t.elements.map((e) => (e.id === element.id ? element : e)),
    }));
  const on = (mine: Tab, element: El, by = side('mine')) => ({
    out: edits.afterOp([mine], putting(element), update(element), [was], by)[0]!,
    left: by.left,
  });

  it('keeps what was changed here in the element it changes, and its ticks', () => {
    const ticked = (done: boolean, text = 'row') => ({ checklistItems: [{ text, done }] });
    expect(
      on(tab([el('a', { x: 5 }), el('b')]), el('a', { label: 'theirs' })).out.elements[0],
    ).toEqual(el('a', { x: 5, label: 'theirs' }));
    const base = tab([el('a', ticked(false))]);
    const element = el('a', ticked(false, 'theirs'));
    const out = edits.afterOp(
      [tab([el('a', ticked(true))])],
      putting(element),
      update(element),
      [base],
      side('mine'),
    );
    expect(out[0]!.elements[0]).toEqual(element);
  });

  it('keeps a tick made here on the rows they wrote', () => {
    const rows = (...list: [string, boolean][]) => ({
      checklistItems: list.map(([text, done]) => ({ text, done })),
    });
    const element = el('a', { ...rows(['one', false], ['new', false]), x: 3 });
    const out = edits.afterOp(
      [tab([el('a', rows(['one', true]))])],
      putting(element),
      update(element),
      [tab([el('a', rows(['one', false]))])],
    );
    expect(out[0]!.elements[0]).toEqual(el('a', { ...rows(['one', true], ['new', false]), x: 3 }));
  });

  it('costs nothing where nothing here waits to be saved', () => {
    const element = el('a', { x: 9 });
    const apply = vi.fn(putting(element));
    const prev = [structuredClone(was)];
    const out = edits.afterOp(prev, apply, update(element), [was]);
    expect(out).toBe(apply.mock.results[0]!.value);
    for (const [screen, saved] of [
      [prev, undefined],
      [[{ ...was, id: 'u' }], [was]],
      [[was], [was]],
    ] as const)
      expect(edits.afterOp([...screen], apply, update(element), saved)).toBe(
        apply.mock.results.at(-1)!.value,
      );
    const nothing = [tab([el('a', { x: 5 })])];
    expect(edits.afterOp(nothing, (t) => t, update(element), [was])).toBe(nothing);
    // An element nobody had yet, and an op of a kind this has no part in.
    const added = [tab([el('a'), el('b'), el('n', { x: 1 })])];
    const named = el('n', { x: 2 });
    expect(edits.afterOp(added, putting(named), update(named), [was])[0]!.elements[2]).toBe(named);
    const other = edits.afterOp(nothing, putting(element), { kind: 'vote', tabId: 't' }, [was]);
    expect(other[0]!.elements[0]).toBe(element);
  });

  it('leaves the other tabs as they are', () => {
    const was = tab([el('a')]);
    const other = { ...tab([]), id: 'other' };
    const element = el('a', { label: 'theirs' });
    const op = { kind: 'el', tabId: 't', op: { kind: 'update', element } };
    const put = (tabs: Tab[]) => tabs.map((t) => (t.id === 't' ? tab([element]) : t));
    const out = edits.afterOp([tab([el('a', { x: 5 })]), other], put, op as never, [was, other]);
    expect(out[0]!.elements[0]).toMatchObject({ x: 5, label: 'theirs' });
    expect(out[1]).toBe(other);
  });

  it('leaves the edits here alone when an op names no element', () => {
    const was = tab([el('a')]);
    const mine = [tab([el('a', { x: 5 })])];
    const op = { kind: 'el', tabId: 't', op: { kind: 'remove' } };
    expect(edits.afterOp(mine, (t) => t, op as never, [was])).toBe(mine);
  });

  it('says when what was changed here is deleted there', () => {
    const by = side('mine');
    const remove = (tabs: Tab[]) =>
      tabs.map((t) => ({ ...t, elements: t.elements.filter((e) => e.id !== 'a') }));
    const op = { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } };
    const out = edits.afterOp([tab([el('a', { x: 5 }), el('b')])], remove, op, [was], by);
    expect(out[0]!.elements).toEqual([el('b')]);
    expect(by.left).toEqual(['removed']);
  });

  it('brings back what was deleted here and changed there, only where theirs stands', () => {
    const mine = tab([el('b')]);
    const element = el('a', { x: 9 });
    expect(on(mine, element).out.elements).toEqual([el('b')]);
    expect(on(mine, element, side('theirs'))).toMatchObject({
      out: { elements: [element, el('b')] },
      left: ['deleted'],
    });
    const patch = { kind: 'patch', id: 'a', set: { x: 9, type: 'text' }, clear: ['label'] };
    const back = (op: object) =>
      edits.afterOp([mine], (t) => t, { kind: 'el', tabId: 't', op }, [was], side('theirs'))[0]!
        .elements;
    expect(back(patch)).toEqual([element, el('b')]);
    expect(back({ kind: 'patch', id: 'a', set: { x: 9 } })).toEqual([element, el('b')]);
    expect(back({ kind: 'remove', id: 'a' })).toEqual([el('b')]);
    expect(back({ kind: 'reorder', ids: ['b', 'a'] })).toEqual([el('b')]);
  });

  it('keeps them through an agent’s changeset', () => {
    const element = el('a', { label: 'agent' });
    const changeset = {
      kind: 'changeset',
      tabId: 't',
      elementOps: [{ kind: 'update', element }],
    };
    const mine = tab([el('a', { x: 5 }), el('b')]);
    const out = edits.afterOp([mine], putting(element), changeset, [was]);
    expect(out[0]!.elements[0]).toEqual(el('a', { x: 5, label: 'agent' }));
    const none = edits.afterOp([mine], putting(element), { kind: 'changeset', tabId: 't' }, [was]);
    expect(none[0]!.elements[0]).toBe(element);
  });

  it('says when a field of the tab changed here is set or cleared there, and merges the ones it can', () => {
    const base = tab([], { name: 'N', font: 'serif', sum: 1, things: { a: '1' } });
    const mine = tab([], { name: 'Mine', font: 'mono', sum: 3, things: { a: '2' } });
    const by = side('mine');
    const meta = (tabs: Tab[]) =>
      tabs.map(({ font: _font, ...t }) => ({
        ...t,
        name: 'Theirs',
        sum: 5,
        things: { a: '9' },
      }));
    const op = {
      kind: 'tab-meta',
      tabId: 't',
      patch: { name: 'Theirs', sum: 5, things: {} },
      clear: ['font'],
    };
    const out = edits.afterOp([mine], meta, op, [base], by)[0]!;
    expect([out.name, out.sum, 'font' in out]).toEqual(['Theirs', 7, false]);
    expect(by.left).toEqual(['name', 'font']);
    // Nothing named, and the same value as here.
    const quiet = side('mine');
    edits.afterOp([mine], meta, { kind: 'tab-meta', tabId: 't' }, [base], quiet);
    const agree = { kind: 'tab-meta', tabId: 't', patch: { name: 'Mine' } };
    edits.afterOp([mine], (tabs) => tabs.map((t) => ({ ...t, x: 1 })), agree, [base], quiet);
    expect(quiet.left).toEqual([]);
  });

  it('merges a field with an op of its own', () => {
    const base = tab([], { things: { a: '1', b: '1' } });
    const apply = (tabs: Tab[]) =>
      tabs.map((t) => ({ ...t, things: { ...(t.things as object), a: 'T' } }));
    const op = { kind: 'thing', tabId: 't' };
    const both = tab([], { things: { a: 'M', b: '1' } });
    expect(edits.afterOp([both], apply, op, [base])[0]!.things).toEqual({ a: 'T+M', b: '1' });
    const elsewhere = tab([el('n')], { things: { a: '1', b: '1' } });
    expect(edits.afterOp([elsewhere], apply, op, [base])[0]!.things).toEqual({ a: 'T', b: '1' });
  });
});

describe('rebaseRecord', () => {
  const join = (t: string, m: string, w?: string) => `${t}+${m}-${w ?? ''}`;
  const all = (keep: Side['keep']) => {
    const by = side(keep);
    const out = rebaseRecord<string>(
      { kept: 'k', theirs: 'T', both: 'T', mineGone: 'T', bothNew: 'T' },
      { kept: 'k', theirs: 't', both: 'M', theirsGone: 'M', mine: 'M', bothNew: 'M' },
      { kept: 'k', theirs: 't', both: 'b', theirsGone: 'g', mineGone: 'g' },
      join,
      by,
    );
    return { out, left: by.left };
  };

  it('puts each together on its own, a removal standing by whose it is', () => {
    const shared = { kept: 'k', theirs: 'T', both: 'T+M-b', mine: 'M', bothNew: 'T+M-' };
    expect(all('mine')).toEqual({ out: shared, left: ['theirsGone'] });
    expect(all('theirs')).toEqual({
      out: { ...shared, mineGone: 'T' },
      left: ['theirsGone', 'mineGone'],
    });
  });

  it('is nothing when none is left', () => {
    expect(rebaseRecord({ a: '1' }, {}, { a: '1' }, join, side('theirs'))).toBeUndefined();
  });
});

describe('byOps', () => {
  type Op = { id: string; v: string };
  type V = Record<string, string>;
  const each = byOps<V, Op>(
    (before, after) =>
      Object.entries(after).flatMap(([id, v]) => (before?.[id] === v ? [] : [{ id, v }])),
    (to, ops) => ({ ...to, ...Object.fromEntries(ops.map((o) => [o.id, o.v])) }),
    (op) => (op.id === 'auto' ? null : op.id),
  );
  const was = { a: '1', b: '1', auto: '1' };

  it('keeps different parts of both, and the same part as the side says', () => {
    const mine = { a: 'M', b: 'M', auto: 'M' };
    const theirs = { a: 'T', b: '1', auto: 'T' };
    expect(each(theirs, mine, was, side('mine'))).toEqual(mine);
    const by = side('theirs');
    expect(each(theirs, mine, was, by)).toEqual({ a: 'T', b: 'M', auto: 'T' });
    expect(by.left).toEqual(['a']);
    const agreed = side('theirs');
    each({ ...was, a: 'M' }, { ...was, a: 'M' }, was, agreed);
    expect(agreed.left).toEqual([]);
  });
});
