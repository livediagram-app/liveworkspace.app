import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Element } from '@liveworkspace/element-model/element';
import {
  PEER_REVEAL_MAX_ITEMS,
  PEER_REVEAL_MS,
  boundsOfElements,
  createRevealStore,
  mergeRevealKind,
  peerRevealId,
  type PeerRevealInput,
} from './changeset-reveals';

describe('createRevealStore', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('holds a reveal until its time, telling subscribers both ways', () => {
    const store = createRevealStore();
    const listener = vi.fn();
    store.subscribe(listener);
    store.add({
      changesetId: 'cs_1',
      tabId: 't1',
      color: '#f00',
      ids: ['a'],
      until: Date.now() + 2000,
    });
    expect(store.getSnapshot()).toHaveLength(1);
    vi.advanceTimersByTime(1999);
    expect(store.getSnapshot()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(store.getSnapshot()).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('keeps one reveal per changeset and clears everything on demand', () => {
    const store = createRevealStore();
    const reveal = {
      changesetId: 'cs_1',
      tabId: 't1',
      color: '#f00',
      ids: ['a'],
      until: Date.now() + 2000,
    };
    store.add(reveal);
    store.add({ ...reveal, ids: ['b'] });
    expect(store.getSnapshot().map((r) => r.ids)).toEqual([['b']]);
    store.clear();
    expect(store.getSnapshot()).toEqual([]);
  });
});

describe("createRevealStore, a peer's edits", () => {
  beforeEach(() =>
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'Date',
        'performance',
      ],
    }),
  );
  afterEach(() => vi.useRealTimers());

  const peer = (
    items: PeerRevealInput['items'],
    presenceId = 'p1',
    tabId = 't1',
  ): PeerRevealInput => ({
    presenceId,
    tabId,
    color: '#0ea5e9',
    name: 'Ada',
    items,
  });
  // No requestAnimationFrame here (node): the flush runs on its 16 ms stand-in (blueprint PA1).
  const frame = () => vi.advanceTimersByTime(16);

  it('turns a burst of ops in one frame into one update, keyed per peer and tab', () => {
    const store = createRevealStore();
    const listener = vi.fn();
    store.subscribe(listener);
    store.addPeer(peer([{ id: 'a', kind: 'added' }]));
    store.addPeer(peer([{ id: 'b', kind: 'changed' }]));
    store.addPeer(peer([{ id: 'c', kind: 'changed' }], 'p2'));
    expect(store.getSnapshot()).toEqual([]);
    frame();
    expect(listener).toHaveBeenCalledTimes(1);
    const reveals = store.getSnapshot();
    expect(reveals.map((r) => r.id)).toEqual([peerRevealId('p1', 't1'), peerRevealId('p2', 't1')]);
    expect(reveals[0]).toMatchObject({ source: 'peer', name: 'Ada', ids: ['a', 'b'] });
    expect(reveals[0]!.items.map((i) => i.kind)).toEqual(['added', 'changed']);
  });

  it('extends a burst rather than restarting what is still pulsing, and restarts a spent mark', () => {
    const store = createRevealStore();
    store.addPeer(peer([{ id: 'a', kind: 'changed' }]));
    frame();
    const first = store.getSnapshot()[0]!.items[0]!;
    vi.advanceTimersByTime(PEER_REVEAL_MS / 2);
    store.addPeer(
      peer([
        { id: 'a', kind: 'changed' },
        { id: 'b', kind: 'changed' },
      ]),
    );
    frame();
    const [a, b] = store.getSnapshot()[0]!.items;
    expect(a!.at).toBe(first.at);
    expect(b!.at).toBeGreaterThan(first.at);
    expect(store.getSnapshot()[0]!.until).toBe(b!.until);
    // a's cycle ends; b's carries the reveal on.
    vi.advanceTimersByTime(PEER_REVEAL_MS / 2);
    expect(store.getSnapshot()[0]!.ids).toEqual(['b']);
    store.addPeer(peer([{ id: 'a', kind: 'changed' }]));
    frame();
    const again = store.getSnapshot()[0]!.items.find((i) => i.id === 'a')!;
    expect(again.at).toBeGreaterThan(first.at);
  });

  it('merges kinds: an addition stays added, a removal wins and keeps its ghost', () => {
    const store = createRevealStore();
    const box = { x: 1, y: 2, width: 3, height: 4 };
    store.addPeer(
      peer([
        { id: 'a', kind: 'added' },
        { id: 'b', kind: 'changed' },
      ]),
    );
    frame();
    store.addPeer(
      peer([
        { id: 'a', kind: 'changed' },
        { id: 'b', kind: 'removed', box },
      ]),
    );
    frame();
    const items = store.getSnapshot()[0]!.items;
    expect(items.map((i) => i.kind)).toEqual(['added', 'removed']);
    expect(items[1]!.box).toEqual(box);
    expect(mergeRevealKind('removed', 'added')).toBe('added');
  });

  it('expires each mark after one cycle and the reveal with its last', () => {
    const store = createRevealStore();
    store.addPeer(peer([{ id: 'a', kind: 'changed' }]));
    frame();
    vi.advanceTimersByTime(PEER_REVEAL_MS - 1);
    expect(store.getSnapshot()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(store.getSnapshot()).toEqual([]);
  });

  it('marks at most PEER_REVEAL_MAX_ITEMS elements, and clear drops what is waiting', () => {
    const store = createRevealStore();
    store.addPeer(
      peer(
        Array.from({ length: PEER_REVEAL_MAX_ITEMS + 5 }, (_, i) => ({
          id: `e${i}`,
          kind: 'removed' as const,
        })),
      ),
    );
    frame();
    expect(store.getSnapshot()[0]!.items).toHaveLength(PEER_REVEAL_MAX_ITEMS);
    store.addPeer(peer([{ id: 'x', kind: 'added' }], 'p2'));
    store.clear();
    frame();
    expect(store.getSnapshot()).toEqual([]);
  });

  it('keeps agent and peer reveals side by side', () => {
    const store = createRevealStore();
    store.add({
      changesetId: 'cs_1',
      tabId: 't1',
      color: '#f00',
      ids: ['a'],
      until: Date.now() + 2000,
    });
    store.addPeer(peer([{ id: 'a', kind: 'changed' }]));
    frame();
    expect(store.getSnapshot().map((r) => r.source)).toEqual(['agent', 'peer']);
  });
});

describe('boundsOfElements', () => {
  const box = (id: string, x: number, y: number): Element => ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y,
    width: 10,
    height: 10,
  });

  it('boxes the named elements still present, and answers null for none', () => {
    const elements = [box('a', 0, 0), box('b', 100, 50), box('c', 500, 500)];
    expect(boundsOfElements(elements, ['a', 'b', 'gone'])).toEqual({ x: 0, y: 0, w: 110, h: 60 });
    expect(boundsOfElements(elements, ['gone'])).toBeNull();
  });
});
