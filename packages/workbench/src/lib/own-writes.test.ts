import { describe, expect, it, vi } from 'vitest';
import {
  createOwnWrites,
  elementsBeforeWrite,
  holdOwnWriteKeys,
  isOwnWriteHeld,
  isTabWriteHeld,
  onOwnWritesReleased,
  ownWriteKey,
  peerOpBeforeOwnWrite,
} from './own-writes';

// docs/specs/012-collaboration/realtime-conflict-resolution.md "Same-element edits converge" (every product).

describe('own writes', () => {
  it('holds a key until every hold of it is released, each release once', () => {
    const writes = createOwnWrites();
    const key = ownWriteKey('t1', 'a');
    const first = holdOwnWriteKeys(writes, [key]);
    const second = holdOwnWriteKeys(writes, [key, ownWriteKey('t1', 'b')]);
    expect(isOwnWriteHeld(writes, 't1', 'a')).toBe(true);
    expect(isOwnWriteHeld(writes, 't2', 'a')).toBe(false);
    first();
    first();
    expect(isOwnWriteHeld(writes, 't1', 'a')).toBe(true);
    second();
    expect(writes.held.size).toBe(0);
    // A hold whose count is already gone (the held map cleared) releases to nothing, never below it.
    const late = holdOwnWriteKeys(writes, [key]);
    writes.held.clear();
    late();
    expect(writes.held.size).toBe(0);
  });

  it('tells its listeners after each release, until they stop', () => {
    const writes = createOwnWrites();
    const listener = vi.fn(() => expect(writes.held.size).toBe(0));
    const stop = onOwnWritesReleased(writes, listener);
    const release = holdOwnWriteKeys(writes, [ownWriteKey('t1', 'a')]);
    release();
    release();
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    holdOwnWriteKeys(writes, [])();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(writes.released.size).toBe(0);
  });
});

describe("a peer's op ordered before our write", () => {
  const tab = (v: string) => ({
    id: 't1',
    elements: [
      { id: 'a', v },
      { id: 'b', v: '' },
    ],
  });
  const op = { kind: 'el', tabId: 't1', op: { kind: 'update', element: { id: 'a' } } };
  const to = (v: string) => (tabs: ReturnType<typeof tab>[]) =>
    tabs.map((t) => ({ ...t, elements: t.elements.map((e) => (e.id === 'a' ? { ...e, v } : e)) }));
  const key = ownWriteKey('t1', 'a');
  const hold = (writes: ReturnType<typeof createOwnWrites>, was: string) =>
    holdOwnWriteKeys(writes, [key], elementsBeforeWrite(tab(was)));

  it('is told against what was there before the write, each one after the last', () => {
    const writes = createOwnWrites();
    const release = hold(writes, 'was');
    const other = { ...tab('x'), id: 't2' };
    expect(peerOpBeforeOwnWrite(writes, [tab('was'), other], op, to('one'))).toEqual({
      before: [tab('was'), other],
      written: false,
    });
    // Our write has landed, and the baseline holds it.
    expect(peerOpBeforeOwnWrite(writes, [tab('ours')], op, to('two'))).toEqual({
      before: [tab('one')],
      written: true,
    });
    // A patch names its element by id, and an op that takes it away leaves the copy before it.
    const patch = { ...op, op: { kind: 'patch', id: 'a' } };
    const gone = (tabs: ReturnType<typeof tab>[]) => tabs.map((t) => ({ ...t, elements: [] }));
    expect(peerOpBeforeOwnWrite(writes, [tab('ours')], patch, gone)!.before).toEqual([tab('two')]);
    expect(peerOpBeforeOwnWrite(writes, [tab('ours')], patch, gone)!.before).toEqual([tab('two')]);
    release();
    expect(peerOpBeforeOwnWrite(writes, [tab('ours')], op, to('x'))).toBeNull();
  });

  it('is told against the next write still held once the first is confirmed', () => {
    const writes = createOwnWrites();
    const [first, second] = [hold(writes, 'was'), hold(writes, 'ours')];
    first();
    expect(peerOpBeforeOwnWrite(writes, [tab('ours')], op, to('x'))).toEqual({
      before: [tab('ours')],
      written: false,
    });
    second();
    expect(writes.before.size).toBe(0);
  });

  it('is unknown for an element nobody had before, or has now', () => {
    const writes = createOwnWrites();
    holdOwnWriteKeys(writes, [key], elementsBeforeWrite(undefined));
    expect(peerOpBeforeOwnWrite(writes, [tab('ours')], op, to('x'))).toBeNull();
    hold(writes, 'was');
    expect(peerOpBeforeOwnWrite(writes, [], op, to('x'))).toBeNull();
    expect(peerOpBeforeOwnWrite(writes, [], { kind: 'tab', tabId: 't1' }, to('x'))).toBeNull();
  });

  it('says whether any write to a tab is held', () => {
    const writes = createOwnWrites();
    hold(writes, 'was');
    expect([isTabWriteHeld(writes, 't1'), isTabWriteHeld(writes, 't')]).toEqual([true, false]);
  });
});
