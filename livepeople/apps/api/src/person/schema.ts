// One person's file, in their Durable Object's own SQLite (livepeople/docs/specs/015-api/api.md). `outbox` holds what the
// index is still owed: keys only, never content. `kept` holds what the object remembers between wakes.
import { outboxParkingStep, type ItemSql } from '@liveworkspace/index-app';

type Exec = ItemSql['exec'];

/** The schema's steps, in order. Only ever add to the end: a stored file has run the ones before. */
const STEPS: readonly ((exec: Exec) => void)[] = [
  (exec) => {
    exec(`CREATE TABLE person (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, owner_id TEXT NOT NULL, team_id TEXT, created_at INTEGER NOT NULL,
      saved_at INTEGER NOT NULL, version INTEGER NOT NULL, details TEXT NOT NULL
    )`);
    exec(`CREATE TABLE records (
      id TEXT PRIMARY KEY, date TEXT NOT NULL, added_at INTEGER NOT NULL, added_by TEXT NOT NULL,
      added_name TEXT NOT NULL, agent TEXT, version INTEGER NOT NULL, data TEXT NOT NULL
    )`);
    exec('CREATE INDEX records_newest ON records (date DESC, added_at DESC)');
    exec(`CREATE TABLE reviews (
      id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, version INTEGER NOT NULL, status TEXT NOT NULL, scale TEXT,
      data TEXT NOT NULL
    )`);
    exec(
      'CREATE TABLE reminders (id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, data TEXT NOT NULL)',
    );
    exec(
      'CREATE TABLE files (id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, data TEXT NOT NULL)',
    );
    exec('CREATE TABLE kept (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
    exec(`CREATE TABLE outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT, person_id TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL DEFAULT ''
    )`);
    outboxParkingStep(exec);
  },
];

/** Whether the object holds a file at all. Reads only, so an id with nobody behind it stays empty. */
export const hasSchema = (sql: ItemSql): boolean =>
  sql.exec("SELECT 1 AS present FROM sqlite_master WHERE name = '_schema'").toArray().length > 0;

export function ensureSchema(sql: ItemSql): void {
  const at = hasSchema(sql)
    ? Number(sql.exec('SELECT version FROM _schema').toArray()[0]?.version ?? 0)
    : 0;
  if (at >= STEPS.length) return;
  sql.exec('CREATE TABLE IF NOT EXISTS _schema (version INTEGER NOT NULL)');
  for (const step of STEPS.slice(at)) step((query, ...bindings) => sql.exec(query, ...bindings));
  sql.exec('DELETE FROM _schema');
  sql.exec('INSERT INTO _schema (version) VALUES (?)', STEPS.length);
}
