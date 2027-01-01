import { DatabaseSync } from 'node:sqlite';
import { ItemDb, type ItemSql } from '@liveworkspace/index-app';
import {
  bindTestRooms,
  nodeItemSql,
  nodeTransaction,
  testIndexGrant,
  testListFolders,
  testOutboxFlush,
  type TestGrantCaller,
  type TestItemGrant,
} from '@liveworkspace/index-app/testing';
import type { IndexClient } from '@liveworkspace/index-client';

// A product's storage for tests (its `test-sqlite-d1.ts` binds it). An item's content is its own Durable Object in
// production; here every item's tables sit in one in-memory SQLite database, behind the env's item database, so a test
// arranges and asserts on them through one handle, and a handler runs as it does inside an item's object. The item
// rooms' RPCs stay the product's, since they are its own modules.
//
// What the index holds in production (liveworkspace/docs/specs/004-index/one-explorer.md) is scaffolding here:
// `test_<item>s` writes a started item's own row (what a create writes), `test_share_links` holds the links the index
// would grant through and `test_folders` the folders it would list.

/** Where a request's test context finds the grant the index would give on an item. */
export const TEST_GRANT_HOOK = '__testGrant';
const TEST_SQL = '__testSql';

/** The database behind an env `itemSqliteD1` made, or undefined for any other. */
export const testSqlOf = (env: unknown): DatabaseSync | undefined =>
  (env as Record<string, unknown>)[TEST_SQL] as DatabaseSync | undefined;

type DbHooks = ConstructorParameters<typeof ItemDb>[1];

export type ItemSqliteBinding<Env extends object> = {
  /** The item's own table (`document`, `plan`). */
  store: string;
  /** The item's column in `test_share_links`, where it is not the table's own (`project_id` for a plan). */
  linkColumn?: string;
  /** Columns the item's row has beside the shared ones, which `test_<item>s` takes too. */
  rowColumns?: readonly string[];
  /** Whether `test_<item>s` also reads the columns the item's row held before the index (`shareable`, `folder_id`). */
  oldColumns: boolean;
  /** What a test link holds: a level beside its role and its expiry's name, or a password. */
  links: 'level' | 'password';
  /** Whether the index's Trash is stood in for (`test_trash`). */
  trash: boolean;
  /** Makes the item's tables. */
  migrate: (exec: ItemSql['exec']) => void;
  /** Wraps the SQL every query goes through. */
  wrapSql?: (sql: ItemSql) => ItemSql;
  /** Wraps the item database's hooks (an index the product keeps in step with each write). */
  wrapHooks?: (sql: ItemSql, hooks: DbHooks) => DbHooks;
  /** The env's names for the item's database and its rooms. */
  database: string;
  room: string;
  /** How a flush drains: each item once, one drain at a time, or one that a drain itself may call. */
  flush: 'each' | 'serial' | 'reentrant';
  drain: (env: Env, itemId: string) => Promise<{ more: boolean }>;
  /** The item's RPCs over the shared tables, and the room's `fetch` handed to the test's own namespace. */
  rooms: (
    env: Env,
    sql: DatabaseSync,
    rooms: DurableObjectNamespace | undefined,
  ) => DurableObjectNamespace;
  /** What the index would grant on an item. */
  grantFor: (sql: DatabaseSync, itemId: string, who: TestGrantCaller) => TestItemGrant | null;
};

export type ItemSqliteD1<Env extends object> = {
  /** The Worker's bindings and the items' database: every content module runs against it. */
  env: Env;
  /** The raw handle, for arranging rows and asserting on them directly. */
  sql: DatabaseSync;
  /** Drain what the items owe the index and the media service now. */
  flush: () => Promise<void>;
};

export function itemSqliteD1<Env extends object>(
  f: ItemSqliteBinding<Env>,
  base: object = {},
): ItemSqliteD1<Env> {
  const { store } = f;
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON');
  const itemSql = f.wrapSql ? f.wrapSql(nodeItemSql(sql)) : nodeItemSql(sql);
  f.migrate((q) => itemSql.exec(q));

  const own = f.rowColumns ?? [];
  const columns = ['id', 'owner_id', 'name', 'team_id', 'source', 'saved_at', 'created_at', ...own];
  sql.exec(`CREATE TEMP VIEW test_${store}s AS
    SELECT ${columns.join(', ')}${f.oldColumns ? ', 0 AS shareable, NULL AS folder_id' : ''}
      FROM ${store}`);
  sql.exec(`CREATE TEMP TRIGGER test_${store}s_insert INSTEAD OF INSERT ON test_${store}s
    BEGIN
      INSERT INTO ${store} (${columns.join(', ')})
      VALUES (NEW.id, NEW.owner_id, COALESCE(NEW.name, ''), NEW.team_id, NEW.source, COALESCE(NEW.saved_at, 0),
              MAX(COALESCE(NEW.created_at, 1), 1)${own.map((c) => `, NEW.${c}`).join('')})
      ON CONFLICT (id) DO UPDATE SET owner_id = excluded.owner_id, name = excluded.name,
        team_id = excluded.team_id, source = excluded.source, saved_at = excluded.saved_at,
        created_at = excluded.created_at;
    END`);
  sql.exec(`CREATE TEMP TABLE test_folders (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, team_id TEXT NULL, parent_id TEXT NULL, name TEXT NOT NULL)`);
  const linkColumn = f.linkColumn ?? `${store}_id`;
  sql.exec(`CREATE TEMP TABLE test_share_links (
    code TEXT PRIMARY KEY, ${linkColumn} TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'edit',
    tab_id TEXT NULL, created_at INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NULL,
    ${f.links === 'level' ? 'level TEXT NULL, expiry TEXT NULL' : 'password TEXT NULL'})`);
  if (f.trash) sql.exec(`CREATE TEMP TABLE test_trash (${linkColumn} TEXT PRIMARY KEY)`);

  const flush = testOutboxFlush(sql, {
    itemColumn: `${store}_id`,
    mode: f.flush,
    drain: (id) => f.drain(env, id),
  });

  const hooks: DbHooks = {
    transaction: nodeTransaction(sql),
    ensureSchema: () => {},
    onWrite: () => {},
  };
  const db = new ItemDb(itemSql, f.wrapHooks ? f.wrapHooks(itemSql, hooks) : hooks);
  const env = { ...base, [f.database]: db.asD1() } as unknown as Env;
  Object.defineProperty(env, TEST_GRANT_HOOK, {
    value: (itemId: string, who: TestGrantCaller) => f.grantFor(sql, itemId, who),
    enumerable: false,
  });
  Object.defineProperty(env, TEST_SQL, { value: sql, enumerable: false });
  // A test that sets the env's rooms later (its relay recorder) gets them wrapped the same way.
  const given = (base as Record<string, DurableObjectNamespace | undefined>)[f.room];
  bindTestRooms(env, f.room, given, (rooms) => f.rooms(env, sql, rooms));
  return { env, sql, flush };
}

/** The index as a test's caller reaches it: its grants by the product's rule, and the folders in `test_folders` (a
 *  person's own, and their teams'). Null for an env of another making. */
export function testIndexClient(
  env: unknown,
  caller: { kind: string; personId?: string; teams?: readonly string[] },
  grantFor: (sql: DatabaseSync, itemId: string, who: TestGrantCaller) => TestItemGrant | null,
): IndexClient | null {
  const sql = testSqlOf(env);
  if (!sql) return null;
  const person = caller.kind === 'delegate' ? (caller.personId ?? null) : null;
  const teams = caller.kind === 'delegate' ? (caller.teams ?? []) : [];
  const client: Partial<IndexClient> = {
    grant: testIndexGrant((itemId, who) => grantFor(sql, itemId, who), person, teams),
    listFolders: testListFolders(sql, person, teams),
  };
  return client as IndexClient;
}

/** A share link the index would grant through, for a product whose links carry a level (as the index's createShareLink
 *  was called). */
export function testLevelLink(
  sql: DatabaseSync,
  linkColumn: string,
  itemId: string,
  code: string,
  level: string,
  tabId: string | null,
): void {
  sql
    .prepare(
      `INSERT INTO test_share_links (code, ${linkColumn}, role, level, tab_id, created_at) VALUES (?, ?, ?, ?, ?, 1)`,
    )
    .run(code, itemId, level, level, tabId);
}

/** A room's `purge`: everything the item stored goes, and the test's room, if there is one, hears it as it did. */
export async function purgeTestItem(
  sql: DatabaseSync,
  store: string,
  itemId: string,
  room: { fetch: typeof fetch } | null,
): Promise<void> {
  sql.exec('SAVEPOINT purge');
  try {
    sql
      .prepare(
        `DELETE FROM tabs WHERE id IN (SELECT tab_id FROM ${store}_tabs WHERE ${store}_id = ?)`,
      )
      .run(itemId);
    sql.prepare(`DELETE FROM ${store} WHERE id = ?`).run(itemId);
    sql.prepare(`DELETE FROM outbox WHERE ${store}_id = ?`).run(itemId);
    sql.exec('RELEASE purge');
  } catch (err) {
    sql.exec('ROLLBACK TO purge');
    sql.exec('RELEASE purge');
    throw err;
  }
  if (!room) return;
  const res = await room.fetch('https://room/purge', { method: 'POST' });
  if (!res.ok) throw new Error(`status ${res.status}`);
}
