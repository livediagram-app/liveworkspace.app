// One person's file, in their Durable Object's own SQLite (livepeople/docs/specs/015-api/api.md). `outbox` holds what the
// index is still owed: keys only, never content. `kept` holds what the object remembers between wakes.
import { automationSchemaStep, itemAutomationSchemaSteps } from '@liveworkspace/automations/room';
import { snapshotImagesSchema } from '@liveworkspace/api-kit/snapshot-image-refs';
import { outboxParkingStep, type ItemSql } from '@liveworkspace/index-app';
import { SNAPSHOT_SCHEMA } from '@liveworkspace/snapshots/server';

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
    // Who has been emailed about what (index-app notify-claims.ts).
    exec(
      'CREATE TABLE notify_claims (key TEXT PRIMARY KEY, sender TEXT NOT NULL, at INTEGER NOT NULL)',
    );
    exec('CREATE INDEX notify_claims_sender ON notify_claims (sender, at)');
    exec('CREATE INDEX notify_claims_at ON notify_claims (at)');
    exec(SNAPSHOT_SCHEMA);
    // The rules engine watches an item's tabs. A person has none, so these two stay empty.
    exec(`CREATE TABLE tabs (
      id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '', rev INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL DEFAULT 0
    )`);
    exec('CREATE TABLE person_tabs (person_id TEXT, tab_id TEXT, order_index INTEGER)');
    const rules = itemAutomationSchemaSteps({ links: 'person_tabs' }).map(({ run }) => run);
    for (const run of [...rules, automationSchemaStep('wake')])
      if (typeof run === 'string') exec(run);
      else run(exec);
  },
  // The photos its snapshots name, so the media service keeps them.
  (exec) =>
    void exec(
      snapshotImagesSchema(
        { table: 'outbox', itemColumn: 'person_id', kind: 'media' },
        { table: 'person', key: 'id' },
      ),
    ),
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
