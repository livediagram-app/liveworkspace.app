import { DatabaseSync } from 'node:sqlite';
import type { GrantClaims } from '@liveworkspace/index-client';
import { nodeItemSql, nodeTransaction } from '@liveworkspace/index-app/testing';
import { afterEach, beforeEach, expect, vi } from 'vitest';
import type { Bound, ItemNoun } from './bindings';

// An item's content in its own SQLite-backed Durable Object (docs/specs/015-api/api.md "Storage"), end to end: the real
// Worker resolves the caller and forwards to the item's object, which answers from its own SQLite and pushes what the
// index and the media service need through its outbox. Every item here gets its own in-memory database (the object's
// `ctx.storage.sql`, node:sqlite behind the SqlStorage surface), so nothing is shared between items, as in production.

export const OWNER = 'guest_owner';

/** `Bearer guest:<id>` stands in for a verified guest token: the test file mocks `auth/accounts` to read it so. */
export const as = (person: string) => ({ Authorization: `Bearer guest:${person}` });

/** The internal door's key, in a world made with `INDEX_KEY: 'index-key'`. */
export const auth = { Authorization: 'Bearer index-key' };

export type StoreRoom = {
  drain: Bound<[], Promise<unknown>>;
  alarm: Bound<[], Promise<void>>;
  servesImage: Bound<[itemId: string, imageId: string, tabId: string | null], unknown>;
  /** Which of these pictures the item still needs, where a deleted one may be offered back. */
  retainedImages?: Bound<[itemId: string, imageIds: string[]], Promise<string[]>>;
  flushAt: number | null;
  state: { getWebSockets: Bound<[], WebSocket[]> };
};

export type StoredItem<R extends StoreRoom = StoreRoom> = {
  room: R;
  db: DatabaseSync;
  /** How many transactions its store has run. */
  transactions: number;
  /** The object evicted and woken again on the same storage: everything in memory starts over. */
  restart: () => R;
};

/** The product's test media service, and the pictures put in it. */
export type StoreMedia = {
  serviceFor: Bound<[env: object], { sql: DatabaseSync; calls: string[] }>;
  images: Bound<[service: unknown, owner: string, ids: string[]], void>;
  owner: (person: string) => Promise<string>;
};

export type ItemStoreBinding<R extends StoreRoom> = ItemNoun & {
  /** The Worker's binding to its rooms, e.g. DOCUMENT_ROOM. */
  namespace: string;
  makeRoom: Bound<[state: object, env: object], R>;
  worker: { fetch: Bound<[request: Request, env: object, ctx?: object], Promise<Response>> };
  /** A fresh platform database, and what of its env the Worker needs. */
  database: () => { sql: DatabaseSync; env?: object };
  setGrantVerifier: (verify: ((token: string) => Promise<GrantClaims | null>) | null) => void;
  clearGrantCache: () => void;
  /** The level of the grant sent for a caller the index gives nothing. */
  strangersHold: 'edit' | 'view';
  shape: string;
};

export type World<R extends StoreRoom = StoreRoom> = {
  d1: { sql: DatabaseSync };
  env: object;
  items: { get: (id: string) => StoredItem<R> | undefined };
  /** The item by an id, its object started if it wasn't. */
  open: (id: string) => StoredItem<R>;
  /** The room's methods the Worker called, in order. */
  calls: string[];
  send: (
    method: string,
    path: string,
    body?: unknown,
    headers?: Record<string, string>,
  ) => Promise<Response>;
};

type NewTab = { id: string; name: string; elements: object[] };

export const count = (db: DatabaseSync, table: string) =>
  Number(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()!.n);

export const grantOf = (item: string, person = OWNER, level = 'edit', owner = person) =>
  `G.${btoa(JSON.stringify({ item, sub: person, level, tab: null, team: null, owner, exp: 9e9 }))}`;

const personOf = (authorization: string | null | undefined) =>
  authorization?.startsWith('Bearer guest:') ? authorization.slice(13) : OWNER;

/** One room per name, each on its own database, with the calls made on it. */
export function roomNamespace<R extends StoreRoom>(makeRoom: (state: object) => R) {
  const items = new Map<string, StoredItem<R>>();
  const calls: string[] = [];
  const open = (name: string): StoredItem<R> => {
    const existing = items.get(name);
    if (existing) return existing;
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    const store = new Map<string, unknown>();
    const transaction = nodeTransaction(db);
    const held = { db, transactions: 0 } as StoredItem<R>;
    const sockets: WebSocket[] = [];
    const state = {
      id: {
        name,
        equals: (other: { name?: string }) => other?.name === name,
        toString: () => name,
      },
      storage: {
        sql: nodeItemSql(db),
        transactionSync: <T>(fn: () => T): T => {
          held.transactions += 1;
          return transaction(fn);
        },
        // One key, or a batch of them (as the ledger's index fetches entries), as the runtime takes either.
        get: async (key: string | string[]) =>
          Array.isArray(key)
            ? new Map(key.filter((k) => store.has(k)).map((k) => [k, store.get(k)]))
            : store.get(key),
        put: async (key: string, value: unknown) => void store.set(key, value),
        delete: async (key: string) => store.delete(key),
        // Sorted, with `startAfter` honoured, as the runtime lists.
        list: async ({ prefix, startAfter }: { prefix: string; startAfter?: string }) =>
          new Map(
            [...store]
              .filter(([key]) => key.startsWith(prefix) && (!startAfter || key > startAfter))
              .sort(([a], [b]) => (a < b ? -1 : 1)),
          ),
        setAlarm: async () => {},
        deleteAlarm: async () => {},
        // The runtime's deleteAll drops the SQLite database with the key-value pairs.
        deleteAll: async () => {
          store.clear();
          db.exec('PRAGMA foreign_keys = OFF');
          const tables = db
            .prepare(
              "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
            )
            .all();
          for (const t of tables) db.exec(`DROP TABLE IF EXISTS "${String(t.name)}"`);
          db.exec('PRAGMA foreign_keys = ON');
        },
      },
      sockets,
      acceptWebSocket: (ws: WebSocket) => void sockets.push(ws),
      getWebSockets: () => [...sockets],
      blockConcurrencyWhile: async (fn: () => Promise<void>) => fn(),
      waitUntil: () => {},
    };
    held.restart = () => {
      held.room = makeRoom(state);
      return held.room;
    };
    held.restart();
    items.set(name, held);
    return held;
  };
  const ns = {
    idFromName: (name: string) => ({ name, equals: (o: { name?: string }) => o?.name === name }),
    get: (id: { name: string }) => {
      const held = open(id.name);
      return new Proxy(held.room, {
        get(_target, prop) {
          // The room as it is now: a restart swaps it.
          const room = held.room;
          const value: unknown = Reflect.get(room, prop, room);
          if (typeof value !== 'function') return value;
          return (...args: unknown[]) => {
            calls.push(String(prop));
            return (value as (...a: unknown[]) => unknown).apply(room, args);
          };
        },
      });
    },
  };
  return { ns, items, calls, open };
}

/** A product's Worker over its items' own objects, bound once per test file. Its stubs are set before each case. */
export function itemStoreKit<R extends StoreRoom>(f: ItemStoreBinding<R>) {
  const { item, store = item, shape } = f;

  // What reached the index: every push the items made, answered as stored. A grant an item asks for (a tab linked in
  // from another of the caller's items) is given at `levelOf`, as the index would: the owner edits their own, anyone
  // else gets nothing unless a case says otherwise.
  const indexCalls: string[] = [];
  const index = {
    ownerOf: (_id: string): string | null => null,
    levelOf: (id: string, person: string): string | null =>
      index.ownerOf(id) === person ? 'edit' : null,
    teamOf: new Map<string, string>(),
  };
  const { levelOf } = index;
  const indexFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    const path = new URL(req.url).pathname;
    indexCalls.push(`${req.method} ${path}`);
    const asked = /^\/api\/index\/items\/([^/]+)\/grant$/.exec(path);
    if (asked) {
      const id = decodeURIComponent(asked[1]!);
      const person = personOf(req.headers.get('Authorization'));
      const level = index.levelOf(id, person);
      if (!level) return Response.json({ error: 'not_found' }, { status: 404 });
      return Response.json({
        grant: grantOf(id, person, level, index.ownerOf(id) ?? person),
        level,
        tabId: null,
        expiresAt: 9e12,
      });
    }
    // A shared tab's drain asks each holder's scope: the item's owner, or the team a case moved it to.
    if (path.endsWith('/app/item-scopes')) {
      const { ids } = await req.json<{ ids: string[] }>();
      return Response.json({
        scopes: ids
          .filter((id) => index.ownerOf(id) !== null)
          .map((id) => ({ id, team: index.teamOf.get(id) ?? null, owner: index.ownerOf(id) })),
      });
    }
    return Response.json({ ok: true });
  };

  beforeEach(() => {
    f.clearGrantCache();
    // The index's grants, signed by a stand-in (`G.<claims>`).
    f.setGrantVerifier(async (token) =>
      token.startsWith('G.') ? (JSON.parse(atob(token.slice(2))) as GrantClaims) : null,
    );
    index.teamOf.clear();
    index.levelOf = levelOf;
    indexCalls.length = 0;
    vi.stubGlobal('fetch', indexFetch);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    f.setGrantVerifier(null);
  });

  const box = (id: string, label = id) => ({
    id,
    type: 'shape',
    shape,
    x: 0,
    y: 0,
    width: 120,
    height: 60,
    label,
  });

  function world(extra: object = {}): World<R> {
    const d1 = f.database();
    const env = { ...d1.env, INDEX_ORIGIN: 'https://index.test', ...extra };
    const { ns, items, calls, open } = roomNamespace((state) => f.makeRoom(state, env));
    Reflect.set(env, f.namespace, ns);
    index.ownerOf = (id) => {
      const db = items.get(id)?.db;
      const started = db?.prepare('SELECT 1 FROM sqlite_master WHERE name = ?').get(store);
      const row = started ? db!.prepare(`SELECT owner_id FROM ${store}`).get() : undefined;
      // A copy has none till its first open.
      return row?.owner_id ? String(row.owner_id) : null;
    };
    const ctx = { waitUntil: () => {}, passThroughOnException: () => {}, props: {} };
    const send: World['send'] = (method, path, body, headers = {}) => {
      const id = path.split('/')[3] ?? (body as { id?: string } | undefined)?.id ?? '';
      const person = personOf(headers.Authorization);
      // Nobody's yet: the person making it holds it.
      const owner = index.ownerOf(id);
      const level = owner === null ? 'edit' : index.levelOf(id, person);
      return f.worker.fetch(
        new Request(`https://api.test${path}`, {
          method,
          headers: {
            ...as(OWNER),
            'X-Index-Grant': grantOf(id, person, level ?? f.strangersHold, owner ?? person),
            'Content-Type': 'application/json',
            ...headers,
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
        env,
        ctx,
      );
    };
    return { d1, env, items, open, calls, send };
  }

  async function create(
    w: World,
    id: string,
    tabs: NewTab[] = [{ id: 't1', name: 'Board', elements: [box('a')] }],
  ) {
    const res = await w.send('POST', `/api/${item}s`, { id, name: id, tabs });
    expect(res.status).toBe(201);
  }

  // Tabs shared between items.
  const link = (w: World, target: string, tabId: string, from: unknown, person = OWNER) =>
    w.send('POST', `/api/${item}s/${target}/tabs/${tabId}/link`, { from }, as(person));
  const labels = (w: World, id: string, tabId = 't1') => {
    const row = w.items.get(id)!.db.prepare('SELECT data FROM tabs WHERE id = ?').get(tabId);
    if (!row) return null;
    return (JSON.parse(String(row.data)) as { elements: { label?: string }[] }).elements.map(
      (e) => e.label,
    );
  };
  const holders = (w: World, id: string, tabId = 't1') =>
    w.items
      .get(id)!
      .db.prepare('SELECT item_id FROM tab_shares WHERE tab_id = ? ORDER BY item_id')
      .all(tabId)
      .map((r) => r.item_id);
  // Writes are ordered by their time, so each waits out the last one's.
  const save = async (w: World, id: string, label: string, tabId = 't1') => {
    await new Promise((r) => setTimeout(r, 2));
    const res = await w.send('PUT', `/api/${item}s/${id}/tabs/${tabId}`, {
      id: tabId,
      name: 'Board',
      elements: [box('a', label)],
    });
    expect(res.status).toBe(200);
  };
  const drain = async (w: World, ...ids: string[]) => {
    for (const id of ids) await w.items.get(id)!.room.drain();
  };
  const sharedTabs = async (w: World, id: string) => {
    const res = await w.send('GET', `/api/${item}s/${id}/shared-tabs`);
    expect(res.status).toBe(200);
    return (await res.json<{ sharedTabs: unknown }>()).sharedTabs;
  };
  /** A, holding a tab `t1`, and B, holding one of its own. */
  async function two() {
    const w = world({ INDEX_KEY: 'index-key' });
    await create(w, 'A', [{ id: 't1', name: 'Board', elements: [box('a', 'From A')] }]);
    await create(w, 'B', [{ id: 'tb', name: 'Own', elements: [] }]);
    return w;
  }

  /** The media service for real, the index's stub for everything else. */
  function mediaWithIndex(media: StoreMedia, env: object) {
    const service = media.serviceFor(env);
    const mediaFetch = globalThis.fetch;
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
      new Request(input, init).url.startsWith('https://media.test')
        ? mediaFetch(input, init)
        : indexFetch(input, init),
    );
    return service;
  }

  return {
    item,
    store,
    index,
    indexCalls,
    box,
    world,
    create,
    link,
    labels,
    holders,
    save,
    drain,
    sharedTabs,
    two,
    mediaWithIndex,
  };
}

export type ItemStoreKit<R extends StoreRoom> = ReturnType<typeof itemStoreKit<R>>;
