// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { noteTabCopied } from './api/tab-stamps';
import { createHeldChanges, heldAs } from './held-changes';

// liveworkspace/docs/specs/011-workbench/two-people-one-element.md "When only the live connection is down". Two people
// and every order of events: @liveworkspace/editor-suites/held-changes-suite.

type Msg = { kind: string; op?: unknown; ref?: number };
const op = (kind: string, more: object = {}): Msg => ({ kind: 'op', op: { kind, ...more } });
const el = (tabId: string, more: object = {}) =>
  op('el', { tabId, op: { kind: 'remove' }, ...more });
const dot = (tabId: string, n = 1) => op('vote', { tabId, n });
const ZERO = '0'.repeat(64);
const readIt = (tabId: string, rev = 0) =>
  op('tab-saved', { tabId, rev, digest: ZERO, refetch: true });

let item = 0;
let id = '';
beforeEach(() => void (id = `item${++item}`));
const make = (max?: number) =>
  createHeldChanges<Msg>(
    id,
    (msg) => msg.kind === 'op' && (msg.op as { kind: string }).kind !== 'cursor',
    max,
  );
const numbers = () => {
  let n = 0;
  return () => ++n;
};
const caughtUp = (ops: { from: string; op: object; seq: number }[] = []) => ({
  ops,
  resync: false,
});

describe('what is held while the socket is down', () => {
  it('asks for each saved tab to be read once, after what is sent as it was, and holds no presence', () => {
    const held = make();
    held.hold(el('t1'));
    held.hold(dot('t2'));
    held.hold(op('cursor'));
    held.hold(op('tab-saved', { tabId: 't1', rev: 7, digest: 'd' }));
    held.hold(op('tab-meta', { tabId: 't3' }));
    held.hold(el('t1'));
    held.hold(op('something-new', { tabId: 't1' }));
    expect(held.opened(true)).toEqual([
      dot('t2'),
      op('something-new', { tabId: 't1' }),
      readIt('t1', 7),
      readIt('t3'),
    ]);
    expect(held.opened(true)).toEqual([]);
  });

  it('is bounded for what is sent as it was, never for the tabs', () => {
    const held = make(2);
    for (let n = 0; n < 5; n++) held.hold(dot('t1', n));
    held.hold(el('t1'));
    expect(held.opened(true)).toEqual([dot('t1', 0), dot('t1', 1), readIt('t1')]);
  });

  it('is dropped when the room is left', () => {
    const held = make();
    held.hold(el('t1'));
    held.hold(dot('t1'));
    held.hold(op('document-meta', { name: 'n', tabs: [] }));
    held.clear();
    expect(held.opened(false)).toEqual([]);
  });

  it('says how every kind is held', () => {
    expect(['el', 'site-meta', 'poll-answer', 'nobody-sorted-it'].map(heldAs)).toEqual([
      'save',
      'list',
      'once',
      null,
    ]);
  });
});

describe('what the room never answered for', () => {
  it('is told again when the socket drops, and forgotten once answered', () => {
    const held = make();
    const next = numbers();
    expect(held.sending(el('t1'), next)).toMatchObject({ ref: 1 });
    expect(held.sending({ ...el('t2'), ref: 40 }, next)).toMatchObject({ ref: 40 });
    held.sending(op('tab-saved', { tabId: 't2', rev: 3 }), next);
    // A dot is not numbered: whether the room counted it is not known, and sent again it could count twice.
    expect(held.sending(dot('t1'), next)).toEqual(dot('t1'));
    held.answered(1);
    held.answered(40);
    held.answered(undefined);
    held.dropped();
    expect(held.opened(true)).toEqual([readIt('t2', 3)]);
  });

  it('keeps the tabs every unanswered list added and deleted', () => {
    const held = make();
    const next = numbers();
    const list = (added: string[], removed: string[], ids: string[]) =>
      op('design-meta', { name: 'n', added, removed, tabs: ids.map((i) => ({ id: i })) });
    held.sending(list(['a', 'b'], ['x'], ['a', 'b']), next);
    held.dropped();
    held.hold(list(['x'], ['b'], ['a', 'x']));
    expect(held.opened(false)).toEqual([list(['a', 'x'], ['b'], ['a', 'x'])]);
  });
});

describe('the list', () => {
  const list = op('site-meta', {
    name: 'old',
    added: ['new'],
    removed: [],
    tabs: [{ id: 't1' }, { id: 'new' }],
  });
  it('waits for the read after the catch-up and goes as it is stored, with a tab still being added', async () => {
    const held = make();
    held.hold(list);
    expect(held.opened(true)).toEqual([]);
    const send = vi.fn();
    let read = () => {};
    const onReadAgain = () => new Promise<void>((done) => (read = done));
    const savedList = () => ({ name: 'now', tabs: [{ id: 't1' }] });
    held.catchUp(caughtUp(), { onReadAgain, savedList }, vi.fn(), send);
    await Promise.resolve();
    expect(send).not.toHaveBeenCalled();
    read();
    await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());
    expect(send).toHaveBeenCalledWith(
      op('site-meta', {
        name: 'now',
        added: ['new'],
        removed: [],
        tabs: [
          { id: 't1', orderIndex: 0 },
          { id: 'new', orderIndex: 1 },
        ],
      }),
    );
  });

  it('still goes when the read fails, and after a resync', async () => {
    for (const resync of [true, false]) {
      const held = make();
      held.hold(list);
      held.opened(true);
      const send = vi.fn();
      const fails = vi.fn(() => Promise.reject(new Error('offline')));
      held.catchUp({ ops: [], resync }, { onResync: fails, onReadAgain: fails }, vi.fn(), send);
      await vi.waitFor(() => expect(send).toHaveBeenCalledWith(list));
      expect(fails).toHaveBeenCalledOnce();
    }
  });
});

describe('a change older than the copy here', () => {
  it('is left out when it names a revision the copy holds', () => {
    const held = make();
    noteTabCopied(id, 't1', 5);
    const named = (savedRev: number) => ({ kind: 'el', tabId: 't1', savedRev });
    expect(held.heard(named(5))).toBeNull();
    expect(held.heard(named(6))).toEqual(named(6));
    expect(held.heard({ ...named(5), tabId: 't2' })).not.toBeNull();
    // A save that could not be refused may have gone over one never seen here: what the copy holds is not known by it.
    noteTabCopied(id, 't1', null);
    expect(held.heard(named(6))).toEqual(named(6));
    expect(held.heard({ kind: 'op-without-tab' })).toEqual({ kind: 'op-without-tab' });
  });

  it('is not told by the revisions of a tab since deleted, which start again when it comes back', () => {
    const held = make();
    const back = (tabId: string) => ({ kind: 'tab', tabId, savedRev: 1 });
    for (const tabId of ['t1', 't2', 't3']) noteTabCopied(id, tabId, 5);
    held.heard({ kind: 'document-meta', removed: ['t1'], added: [], tabs: [{ id: 't3' }] });
    expect(held.heard(back('t1'))).toEqual(back('t1'));
    expect(held.heard(back('t2'))).toBeNull();
    // An older editor's list says it by leaving the tab out.
    held.heard({ kind: 'document-meta', tabs: [{ id: 't3' }] });
    expect(held.heard(back('t2'))).toEqual(back('t2'));
    expect(held.heard(back('t3'))).toBeNull();
  });

  it('from an older editor is left out of a catch-up when the tab was copied since, and the store asked', () => {
    const held = make();
    held.heard({ kind: 'el', tabId: 't1' });
    noteTabCopied(id, 't1');
    held.opened(true);
    const order: string[] = [];
    const ops = [
      { from: 'b', op: { kind: 'el', tabId: 't1' }, seq: 1 },
      { from: 'b', op: { kind: 'vote', tabId: 't1' }, seq: 2 },
      { from: 'b', op: { kind: 'el', tabId: 't2' }, seq: 3 },
      { from: 'b', op: { kind: 'el', tabId: 't1', savedRev: 9 }, seq: 4 },
    ];
    const onReadAgain = async () => void order.push('read');
    const apply = (_from: string, _op: object, seq: number) => void order.push(`op ${seq}`);
    held.catchUp(caughtUp(ops), { onReadAgain }, apply, vi.fn());
    expect(order).toEqual(['read', 'op 2', 'op 3', 'op 4']);
    // The dot may not have been stored yet when the tab was read: its save has it read once more.
    const saved = { kind: 'tab-saved', tabId: 't1', rev: 9 };
    expect(held.heard(saved)).toEqual({ ...saved, refetch: true });
    expect(held.heard(saved)).toEqual(saved);
  });

  it('is applied when nothing was copied since, and nothing is read', () => {
    const held = make();
    noteTabCopied(id, 't1');
    held.sending(el('t1'), () => 1);
    held.answered(1);
    held.opened(true);
    const onReadAgain = vi.fn(async () => {});
    const apply = vi.fn();
    const ops = [{ from: 'b', op: { kind: 'el', tabId: 't1' }, seq: 1 }];
    held.catchUp(caughtUp(ops), { onReadAgain }, apply, vi.fn());
    expect(apply).toHaveBeenCalledOnce();
    expect(onReadAgain).not.toHaveBeenCalled();
  });
});

it('has the next save of a tab read once more when a dot was held beside it', () => {
  const held = make();
  const next = numbers();
  held.hold(el('t1'));
  held.hold(dot('t1'));
  for (const msg of held.opened(true)) held.sending(msg, next);
  const saved = op('tab-saved', { tabId: 't1', rev: 8, digest: 'd' });
  expect(held.sending(saved, next).op).toMatchObject({ rev: 8, refetch: true });
  expect(held.sending(saved, next).op).toEqual(saved.op);
});
