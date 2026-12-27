import { describe, expect, it, vi } from 'vitest';
import { createTabCalls } from './tab-calls';
import { TabStaleError } from './tab-stale';

// "A save over a newer copy" (each product's docs/specs/006-*/delta-saves.md), over a stand-in api that keeps one tab
// and refuses as the real one does.

type El = { id: string; type: string; label?: string };
type Tab = { id: string; name: string; elements: El[] };
const el = (id: string, label: string): El => ({ id, type: 'box', label });
const tab = (...elements: El[]): Tab => ({ id: 't1', name: 'Board', elements });

function setup(stored: El[], opts: { readFails?: boolean } = {}) {
  const store = { rev: 4, elements: stored };
  const sent: string[] = [];
  const reads = { fail: false };
  const headerOf = (init: RequestInit, name: string) => new Headers(init.headers).get(name);
  const apiFetch = vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    sent.push(`${method}${url.endsWith('/delta') ? ' delta' : ''}`);
    if (method === 'GET') {
      if (reads.fail) return new Response(null, { status: 500 });
      return Response.json({ tab: { id: 't1', name: 'Board', ...store } });
    }
    const over = headerOf(init, 'X-Tab-Base-Rev');
    if (url.endsWith('/delta')) {
      return Response.json({ error: 'delta_refused', reason: 'stale_base' }, { status: 409 });
    }
    if (over !== null && Number(over) < store.rev) {
      return Response.json({ error: 'stale_base' }, { status: 409 });
    }
    store.elements = (JSON.parse(init.body as string) as Tab).elements;
    store.rev++;
    return Response.json({ tab: { ...store } });
  });
  const calls = createTabCalls<Tab, null, unknown>({
    core: {
      API_BASE: '/api',
      apiFetch,
      apiHeaders: async () => ({}),
      expectOk: async (res) => (await res.json()) as never,
      expectOkOrNull: async (res) => (await res.json()) as never,
      expectOkVoid: async (res) => {
        if (!res.ok) throw new Error(`failed ${res.status}`);
      },
      apiDelete: async () => {},
      tabForWire: (t) => t,
      saveTimeoutSignal: () => new AbortController().signal,
    },
    itemPath: 'documents',
    idKey: 'documentId',
    changesetSeenHeader: 'X-Changeset-Seen',
    offline: {
      isOfflineId: async () => false,
      isOfflineIdSync: () => false,
      loadTab: async () => null,
      saveTab: async () => {},
      deleteTab: async () => {},
      saveMeta: async () => {},
      recordOpen: async () => {},
    },
    unloadHeaders: () => ({}),
    noGrantWait: null,
    delta: {
      diff: (before, after) =>
        after
          .filter((e) => JSON.stringify(e) !== JSON.stringify(before.find((b) => b.id === e.id)))
          .map((e) => ({ kind: 'update', element: e })),
    },
  });
  // Someone else's save, unheard here.
  const theirs = (...elements: El[]) => {
    store.rev++;
    store.elements = elements;
    if (opts.readFails) reads.fail = true;
  };
  const load = (o = {}) => calls.loadTabRevisioned('me', 'd1', 't1', null, o);
  const save = (t: Tab, o = {}) => calls.saveTab('me', 'd1', t, null, o);
  const flush = (t: Tab) =>
    calls.flushSavesBeacon({
      ownerId: 'me',
      itemId: 'd1',
      shareCode: null,
      changedTabs: [t],
      deletedIds: [],
      loadedTabIds: new Set(['t1']),
      orderChanged: false,
      nameChanged: false,
      name: 'Doc',
      tabs: [t],
    });
  return { calls, store, sent, theirs, load, save, flush };
}

const big = (label: string) => [
  el('a', label),
  ...Array.from({ length: 30 }, (_, i) => el(`e${i}`, 'x'.repeat(40))),
];

describe('a guarded save', () => {
  it('is refused for a newer copy, whole or as a delta, and never followed by the whole tab', async () => {
    for (const [first, mine] of [
      [[el('a', 'a')], [el('a', 'mine')]],
      [big('a'), big('mine')],
    ] as const) {
      const { store, theirs, load, save, sent } = setup([...first]);
      await load();
      theirs(el('b', 'theirs'));
      sent.length = 0;
      await expect(save(tab(...mine), { refuseStale: true })).rejects.toThrow(TabStaleError);
      // A save queued behind it is refused too.
      await expect(save(tab(...mine), { refuseStale: true })).rejects.toThrow(TabStaleError);
      expect(store.elements).toEqual([el('b', 'theirs')]);
      expect(sent).toHaveLength(2);
    }
  });

  it('is made over the copy its own last save left, and an unguarded one goes over whatever is stored', async () => {
    const { store, theirs, load, save } = setup([el('a', 'a')]);
    await load();
    await save(tab(el('a', '1')), { refuseStale: true });
    await save(tab(el('a', '2')), { refuseStale: true });
    expect(store.elements).toEqual([el('a', '2')]);
    theirs(el('b', 'theirs'));
    await save(tab(el('a', '3')));
    expect(store.elements).toEqual([el('a', '3')]);
  });

  it('is still made over the older copy until a load that was not held is on screen', async () => {
    const { theirs, load, save } = setup([el('a', 'a')]);
    await load();
    theirs(el('b', 'theirs'));
    const read = await load({ hold: false });
    await expect(save(tab(el('a', 'mine')), { refuseStale: true })).rejects.toThrow(TabStaleError);
    read!.hold!();
    await expect(
      save(tab(el('a', 'mine'), el('b', 'theirs')), { refuseStale: true }),
    ).resolves.toBe(6);
  });

  it('is not made over a copy read for something else', async () => {
    const { calls, theirs, load, save } = setup([el('a', 'a')]);
    await load();
    theirs(el('b', 'theirs'));
    await calls.loadTab('me', 'd1', 't1', null);
    await expect(save(tab(el('a', 'mine')), { refuseStale: true })).rejects.toThrow(TabStaleError);
  });
});

describe('the unload flush over a newer copy', () => {
  it('puts what changed here onto it, where the page lives on', async () => {
    const { store, theirs, load, flush } = setup([el('a', 'a'), el('b', 'b'), el('c', 'c')]);
    await load();
    theirs(el('a', 'a'), el('b', 'theirs'), el('c', 'c'), el('t', 'added there'));
    // Here: a changed, c deleted, n added.
    flush(tab(el('a', 'mine'), el('b', 'b'), el('n', 'added here')));
    await vi.waitFor(() => expect(store.rev).toBe(6));
    expect(store.elements).toEqual([
      el('a', 'mine'),
      el('b', 'theirs'),
      el('t', 'added there'),
      el('n', 'added here'),
    ]);
  });

  it('leaves the newer copy alone when it cannot be read', async () => {
    const { store, theirs, load, flush, sent } = setup([el('a', 'a')], { readFails: true });
    await load();
    theirs(el('b', 'theirs'));
    sent.length = 0;
    flush(tab(el('a', 'mine')));
    await vi.waitFor(() => expect(sent).toEqual(['PUT', 'GET']));
    await new Promise((done) => setTimeout(done, 0));
    expect(store.elements).toEqual([el('b', 'theirs')]);
    expect(sent).toEqual(['PUT', 'GET']);
  });
});
