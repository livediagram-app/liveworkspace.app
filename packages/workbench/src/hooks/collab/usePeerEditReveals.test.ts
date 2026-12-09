import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRevealStore } from '../../lib/changeset-reveals';
import { createPeerEditFeed } from './usePeerEditReveals';

// liveworkspace/docs/specs/011-workbench/peer-activity.md "A peer's edit shows where it lands": which ops from whom
// become a reveal.
describe('createPeerEditFeed', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setUp(opts: { enabled?: boolean; dragging?: string[] } = {}) {
    const store = createRevealStore();
    const feed = createPeerEditFeed({
      store: () => store,
      readBox: (_tabId, id) => (id === 'gone' ? { x: 5, y: 6, width: 7, height: 8 } : null),
      isDragging: (id) => (opts.dragging ?? []).includes(id),
      enabled: () => opts.enabled ?? true,
    });
    feed.setPeers(
      [
        { id: 'me', name: 'Me', color: '#000' },
        { id: 'p1', name: 'Ada', color: '#0ea5e9' },
      ],
      'me',
    );
    const flush = () => vi.advanceTimersByTime(16);
    return { store, feed, flush };
  }
  const add = (id: string) => ({
    kind: 'el',
    tabId: 't1',
    op: { kind: 'add', element: { id }, at: 0 },
  });
  const update = (id: string) => ({
    kind: 'el',
    tabId: 't1',
    op: { kind: 'update', element: { id } },
  });

  it("reveals a peer's edit in their name and colour", () => {
    const { store, feed, flush } = setUp();
    feed.receivePeerEdit('p1', add('a'));
    flush();
    expect(store.getSnapshot()).toMatchObject([
      { id: 'peer:p1:t1', color: '#0ea5e9', name: 'Ada', items: [{ id: 'a', kind: 'added' }] },
    ]);
  });

  it('shows nothing for our own echo, an agent, a stranger, or with the setting off', () => {
    const { store, feed, flush } = setUp();
    feed.receivePeerEdit('me', add('a'));
    feed.receivePeerEdit('system', add('a'));
    feed.receivePeerEdit('stranger', add('a'));
    flush();
    expect(store.getSnapshot()).toEqual([]);
    const off = setUp({ enabled: false });
    off.feed.receivePeerEdit('p1', add('a'));
    off.flush();
    expect(off.store.getSnapshot()).toEqual([]);
  });

  it("keeps a removed element's old bounds as its ghost", () => {
    const { store, feed, flush } = setUp();
    feed.receivePeerEdit('p1', { kind: 'el', tabId: 't1', op: { kind: 'remove', id: 'gone' } });
    flush();
    expect(store.getSnapshot()[0]!.items[0]).toMatchObject({
      kind: 'removed',
      box: { x: 5, y: 6, width: 7, height: 8 },
    });
  });

  it('pulses nothing for the change that lands a drag their preview already showed', () => {
    const { store, feed, flush } = setUp({ dragging: ['p1'] });
    feed.receivePeerEdit('p1', update('a'));
    flush();
    expect(store.getSnapshot()).toEqual([]);
    feed.receivePeerEdit('p1', add('b'));
    flush();
    expect(store.getSnapshot()[0]!.ids).toEqual(['b']);
  });

  it('forgets a peer who left', () => {
    const { store, feed, flush } = setUp();
    feed.setPeers([{ id: 'me', name: 'Me', color: '#000' }], 'me');
    feed.receivePeerEdit('p1', add('a'));
    flush();
    expect(store.getSnapshot()).toEqual([]);
  });
});

describe('receiveWrite', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('marks a relayed write under its writer, and nothing with the setting off', () => {
    const store = createRevealStore();
    let on = true;
    const feed = createPeerEditFeed({
      store: () => store,
      readBox: () => null,
      isDragging: () => false,
      enabled: () => on,
    });
    feed.receiveWrite({ id: 'w', name: 'Ada', color: '#f00' }, 'cards', [
      { id: 'card:a', kind: 'changed' },
    ]);
    vi.advanceTimersByTime(16);
    expect(store.getSnapshot()).toMatchObject([
      { source: 'peer', tabId: 'cards', color: '#f00', name: 'Ada', ids: ['card:a'] },
    ]);
    store.clear();
    on = false;
    feed.receiveWrite({ id: 'w', name: 'Ada', color: '#f00' }, 'cards', [
      { id: 'card:b', kind: 'changed' },
    ]);
    vi.advanceTimersByTime(16);
    expect(store.getSnapshot()).toEqual([]);
  });
});
