import { describe, expect, it, vi } from 'vitest';
import { createTabCalls } from './tab-calls';
import { TabStaleError } from './tab-stale';
import type { TabDraftRecord } from './tab-drafts';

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
  // The next write's network: `drop` stores it and loses the answer; `until` holds it before it is stored.
  const net: { drop?: boolean; until?: Promise<void> } = {};
  const bodies: string[] = [];
  const drafts = new Map<string, TabDraftRecord>();
  const headerOf = (init: RequestInit, name: string) => new Headers(init.headers).get(name);
  const apiFetch = vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    sent.push(`${method}${url.endsWith('/delta') ? ' delta' : ''}`);
    if (method === 'GET') {
      if (reads.fail) return new Response(null, { status: 500 });
      return Response.json({ tab: { id: 't1', name: 'Board', ...store } });
    }
    const { drop, until } = net;
    net.drop = false;
    net.until = undefined;
    bodies.push(init.body as string);
    if (until) await until;
    const over = headerOf(init, 'X-Tab-Base-Rev');
    if (url.endsWith('/delta')) {
      return Response.json({ error: 'delta_refused', reason: 'stale_base' }, { status: 409 });
    }
    if (over !== null && Number(over) < store.rev) {
      return Response.json({ error: 'stale_base' }, { status: 409 });
    }
    store.elements = (JSON.parse(init.body as string) as Tab).elements;
    store.rev++;
    if (drop) throw new TypeError('the connection dropped');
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
    drafts: {
      read: async (key) => drafts.get(key),
      write: (key, record) => void drafts.set(key, record),
      remove: (key) => void drafts.delete(key),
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
  return { calls, store, sent, theirs, load, save, flush, net, bodies, drafts };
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

describe('a save nobody answered', () => {
  it('comes with the copy read back after the next save is refused, until that copy is on screen', async () => {
    const { store, load, save, net } = setup([el('a', 'a')]);
    await load();
    net.drop = true;
    const first = tab(el('a', 'a'), el('n', 'new'));
    await expect(save(first, { refuseStale: true })).rejects.toThrow('dropped');
    expect(store.rev).toBe(5);
    const next = tab(el('a', 'a'), el('n', 'newer'));
    await expect(save(next, { refuseStale: true })).rejects.toThrow(TabStaleError);
    const read = await load({ hold: false });
    expect(read!.unanswered).toEqual([first]);
    read!.hold!();
    await expect(save(next, { refuseStale: true })).resolves.toBe(6);
    expect((await load({ hold: false }))!.unanswered).toBeUndefined();
  });
});

describe('the unload flush behind a save still out', () => {
  const both = tab(el('a', 'saving'), el('b', 'last'));
  it('is stored whichever of the two lands first', async () => {
    for (const saveFirst of [true, false]) {
      const { store, load, save, flush, net, sent } = setup([el('a', 'a'), el('b', 'b')]);
      await load();
      sent.length = 0;
      let release!: () => void;
      net.until = new Promise((resolve) => (release = resolve));
      const out = save(tab(el('a', 'saving'), el('b', 'b')), { refuseStale: true });
      await vi.waitFor(() => expect(net.until).toBeUndefined());
      if (saveFirst) {
        // The flush leaves while the save is out, and reaches the api after it.
        let arrive!: () => void;
        net.until = new Promise((resolve) => (arrive = resolve));
        flush(both);
        release();
        await out;
        arrive();
      } else {
        flush(both);
        await vi.waitFor(() => expect(store.rev).toBe(5));
        release();
        await expect(out).rejects.toThrow(TabStaleError);
      }
      await vi.waitFor(() => expect(store.elements).toEqual(both.elements));
      // At once: never refused for the save it follows, which a closed page could not answer.
      expect(sent).toEqual(['PUT', 'PUT']);
    }
  });

  it("goes as a delta over that save's copy when the tab is past the keepalive budget", async () => {
    const huge = (label: string, last: string) => [
      ...big(label),
      ...Array.from({ length: 100 }, (_, i) => el(`h${i}`, 'y'.repeat(800))),
      el('z', last),
    ];
    const { load, save, flush, net, bodies } = setup(huge('a', 'z'));
    await load();
    net.until = new Promise(() => {});
    void save(tab(...huge('saving', 'z')), { refuseStale: true });
    await vi.waitFor(() => expect(net.until).toBeUndefined());
    flush(tab(...huge('saving', 'last')));
    const delta = JSON.parse(bodies[1]!) as { baseRev: number; ops: { element: El }[] };
    expect(delta.baseRev).toBe(5);
    expect(delta.ops.map((op) => op.element)).toEqual([el('z', 'last')]);
  });

  it('leaves a draft that comes back over the save it was behind, and not over anyone else', async () => {
    for (const theirsToo of [false, true]) {
      const { calls, store, load, save, flush, net, drafts, theirs } = setup([el('a', 'a')]);
      await load();
      net.drop = true;
      await expect(save(tab(el('a', 'one')), { refuseStale: true })).rejects.toThrow('dropped');
      // The page closes with one more edit, whose flush never arrives.
      net.until = new Promise(() => {});
      flush(tab(el('a', 'two')));
      expect([...drafts.values()][0]).toMatchObject({ baseRev: 4, own: [expect.any(String)] });
      expect(store).toMatchObject({ rev: 5, elements: [el('a', 'one')] });
      if (theirsToo) theirs(el('a', 'one'), el('b', 'theirs'));
      await load({ draft: true });
      const back = calls.takeDraftReplay('me', 'd1', 't1');
      expect(back?.elements ?? null).toEqual(theirsToo ? null : [el('a', 'two')]);
    }
  });
});
