import { expect } from 'vitest';
import type { ItemGrant } from '@liveworkspace/index-app';
import type { Bound, ItemNoun, RouteBindings, SqliteD1, TestElement } from './bindings';

export const OWNER = 'user_owner';

export type TabSaveBinding<Db extends SqliteD1, El extends { id: string }> = ItemNoun &
  RouteBindings & {
    sqliteD1: Bound<[env?: Partial<Db['env']>], Db>;
    /** A shape the product draws. */
    shape: string;
    elementFingerprint: Bound<[element: El], string>;
  };

/** What a tab save's tests stand on: item `D` with one tab `t1` in SQLite, its stored elements and revision, and a
 *  changeset recorded behind the saver's back. */
export function tabSaveKit<Db extends SqliteD1, El extends { id: string } = TestElement>(
  f: TabSaveBinding<Db, El>,
) {
  const { item, store = item, handleItems, makeTestRouteContext, sqliteD1 } = f;

  const box = (id: string, label = id) =>
    ({
      id,
      type: 'shape',
      shape: f.shape,
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      label,
    }) as unknown as El;

  function call(
    db: Db,
    method: string,
    path: string,
    opts: {
      body?: unknown;
      headers?: Record<string, string>;
      token?: boolean;
      // A share-link visitor: who they are and the grant they hold.
      visitor?: { owner: string; grant: ItemGrant };
    } = {},
  ) {
    const { body, headers, visitor } = opts;
    return handleItems(
      makeTestRouteContext(
        method,
        path,
        visitor
          ? { env: db.env, body, headers, ...visitor }
          : {
              env: db.env,
              body,
              headers,
              owner: OWNER,
              accountUserId: opts.token ? null : OWNER,
              verifiedUserId: OWNER,
              token: opts.token ? { id: 'tok_1' } : null,
            },
      ),
    );
  }

  // A share link's grant on item D at `level`, scoped to `tab` when given.
  const grantAt = (level: ItemGrant['level'], tab: string | null = null): ItemGrant => ({
    item: 'D',
    level,
    tab,
    sub: 'link:abc',
    team: null,
    exp: 2_000_000_000,
    shareCode: 'abc',
    token: 'g',
  });

  async function itemWith(elements: El[], env: Partial<Db['env']> = {}): Promise<Db> {
    const db = sqliteD1(env);
    const res = await call(db, 'POST', `/api/${item}s`, {
      body: { id: 'D', name: 'Board', tabs: [{ id: 't1', name: 'Board', elements }] },
    });
    expect(res.status).toBe(201);
    return db;
  }

  const storedTab = <T extends object = Record<string, unknown>>(db: Db, tabId = 't1') =>
    JSON.parse(
      db.sql.prepare('SELECT data FROM tabs WHERE id = ?').get(tabId)!.data as string,
    ) as T;
  const stored = (db: Db, tabId = 't1') => storedTab<{ elements: El[] }>(db, tabId).elements;
  const revOf = (db: Db) => db.sql.prepare("SELECT rev FROM tabs WHERE id = 't1'").get()!.rev;

  // A changeset recorded as the pipeline records it: the tab advanced to `rev` with `n` added.
  // Straight through SQLite, so a test may run it from inside an intercepted D1 batch.
  function recordAdd(db: Db, n: El, createdAt = Date.now()): number {
    const rev = Number(revOf(db)) + 1;
    const elements = [...stored(db), n];
    const id = `cs_${String(rev).padStart(10, '0')}`;
    const fingerprints = { before: {}, after: { [n.id]: f.elementFingerprint(n) } };
    db.sql
      .prepare("UPDATE tabs SET data = ?, rev = ? WHERE id = 't1'")
      .run(JSON.stringify({ elements }), rev);
    db.sql
      .prepare(
        `INSERT INTO agent_changesets (id, ${store}_id, tab_id, rev, author_id, author_name,
           author_color, token_id, fingerprints, added, changed, removed, created_at)
         VALUES (?, 'D', 't1', ?, ?, 'Webber', '#0ea5e9', 'tok_1', ?, 1, 0, 0, ?)`,
      )
      .run(id, rev, OWNER, JSON.stringify(fingerprints), createdAt);
    db.sql
      .prepare("INSERT INTO agent_changeset_parts (changeset_id, part, data) VALUES (?, 'ops', ?)")
      .run(id, JSON.stringify([{ kind: 'add', element: n, at: elements.length - 1 }]));
    return rev;
  }

  const save = (db: Db, elements: El[], headers: Record<string, string> = {}, extra = {}) =>
    call(db, 'PUT', `/api/${item}s/D/tabs/t1`, {
      body: { id: 't1', name: 'Board', elements, ...extra },
      headers,
    });

  return { ...f, store, box, call, grantAt, itemWith, storedTab, stored, revOf, recordAdd, save };
}

export type TabSaveKit<
  Db extends SqliteD1 = SqliteD1,
  El extends { id: string } = TestElement,
> = ReturnType<typeof tabSaveKit<Db, El>>;
