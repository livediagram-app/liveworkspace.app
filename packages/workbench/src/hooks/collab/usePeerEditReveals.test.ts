import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRevealStore } from '../../lib/changeset-reveals';
import { createPeerEditFeed, revealAgentChangeset } from './usePeerEditReveals';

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

  it('shows nothing for our own echo, an unnamed system op, a stranger, or with the setting off', () => {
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

  it("marks an agent's article write the api relayed under the writer it names", () => {
    const { store, feed, flush } = setUp();
    feed.receivePeerEdit('system', {
      kind: 'article',
      tabId: 't1',
      flow: 'f1',
      ops: [{ kind: 'put', block: { id: 'b1' } }],
      by: { name: 'Webber', color: '#f97316' },
    });
    flush();
    expect(store.getSnapshot()).toMatchObject([
      {
        id: 'peer:write:agent:Webber:t1',
        name: 'Webber',
        color: '#f97316',
        items: [{ id: 'article:f1:b1', kind: 'changed' }],
      },
    ]);
  });

  it("names an agent's relayed write as the agent, by the product's nameAgent", () => {
    const store = createRevealStore();
    const feed = createPeerEditFeed({
      store: () => store,
      readBox: () => null,
      isDragging: () => false,
      enabled: () => true,
      nameAgent: (owner) => `${owner}'s Agent`,
    });
    feed.receivePeerEdit('system', {
      kind: 'article',
      tabId: 't1',
      flow: 'f1',
      ops: [{ kind: 'put', block: { id: 'b1' } }],
      by: { name: 'Webber', color: '#f97316' },
    });
    vi.advanceTimersByTime(16);
    expect(store.getSnapshot()).toMatchObject([{ name: "Webber's Agent", color: '#f97316' }]);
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

// agent-changesets.md "In the editor": an agent's changeset revealed as a person's edit.
describe('revealAgentChangeset', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const readBox = (_tabId: string, id: string) =>
    id === 'gone' ? { x: 1, y: 2, width: 3, height: 4 } : null;
  const changeset = {
    tabId: 't1',
    author: { name: 'Webber', color: '#0ea5e9' },
    agentKey: 'abc',
    elementOps: [
      { kind: 'add', element: { id: 'a' }, at: 0 },
      { kind: 'update', element: { id: 'b' } },
      { kind: 'remove', id: 'gone' },
    ],
  };

  it("marks each element by its kind under the author's name, with a removed one's ghost", () => {
    const store = createRevealStore();
    revealAgentChangeset(store, changeset, readBox, () => true);
    vi.advanceTimersByTime(16);
    expect(store.getSnapshot()).toMatchObject([
      {
        id: 'peer:agent:abc:t1',
        source: 'peer',
        name: 'Webber',
        color: '#0ea5e9',
        items: [
          { id: 'a', kind: 'added' },
          { id: 'b', kind: 'changed' },
          { id: 'gone', kind: 'removed', box: { x: 1, y: 2, width: 3, height: 4 } },
        ],
      },
    ]);
  });

  it('makes a burst from one agent on a tab one reveal', () => {
    const store = createRevealStore();
    revealAgentChangeset(store, changeset, readBox, () => true);
    revealAgentChangeset(
      store,
      { ...changeset, elementOps: [{ kind: 'add', element: { id: 'c' }, at: 0 }] },
      readBox,
      () => true,
    );
    vi.advanceTimersByTime(16);
    expect(store.getSnapshot()).toHaveLength(1);
    expect(store.getSnapshot()[0]!.ids).toEqual(['a', 'b', 'gone', 'c']);
  });

  it("draws nothing with Highlight Others' Changes off, or for a changeset that names nothing", () => {
    const store = createRevealStore();
    revealAgentChangeset(store, changeset, readBox, () => false);
    revealAgentChangeset(store, { ...changeset, elementOps: [] }, readBox, () => true);
    vi.advanceTimersByTime(16);
    expect(store.getSnapshot()).toEqual([]);
  });
});
