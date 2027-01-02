// A site's publishing tables (docs/specs/040-publishing/blueprints/publish-api.md "Design Durable Object tables"),
// in the site's own SQLite beside its content, versioned by `_publish_schema` apart from `_site_schema` so the
// two never step on each other. Made on a site's first publishing call; a later change adds a step, never edits
// one.

const STEPS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS publish_builds (
     id       TEXT PRIMARY KEY,
     at       INTEGER NOT NULL,
     by       TEXT NOT NULL,
     by_name  TEXT,
     kind     TEXT NOT NULL CHECK (kind IN ('publish', 'rollback')),
     of_build TEXT,
     pages    INTEGER NOT NULL,
     bytes    INTEGER NOT NULL,
     manifest TEXT NOT NULL,
     kept     INTEGER NOT NULL
   )`,
  'CREATE INDEX IF NOT EXISTS publish_builds_by_at ON publish_builds (at)',
  `CREATE TABLE IF NOT EXISTS publish_pictures (
     address      TEXT PRIMARY KEY,
     sha          TEXT NOT NULL,
     width        INTEGER NOT NULL,
     height       INTEGER NOT NULL,
     content_type TEXT NOT NULL,
     bytes        INTEGER NOT NULL
   )`,
  'CREATE TABLE IF NOT EXISTS publish_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
  // The rule that published, by id (another app's as `<app>:<item>:<rule>`); null for a person. Rules' share of the
  // hour's publishes is counted by it (docs/specs/013-workspace/automations.md "Publish Site").
  'ALTER TABLE publish_builds ADD COLUMN rule TEXT',
  // What a timed change's own publish did (timed-changes.md "What people see"), for History; null for any other.
  'ALTER TABLE publish_builds ADD COLUMN timed TEXT',
  // Each rule's timed change (publish/timed/timed-store.ts): one a rule, and when it next needs the room awake.
  `CREATE TABLE IF NOT EXISTS publish_timed (
     rule  TEXT PRIMARY KEY,
     phase TEXT NOT NULL,
     seq   INTEGER NOT NULL,
     due   INTEGER,
     body  TEXT NOT NULL
   )`,
  // Words from outside waiting for a person's yes, and what was said of them (publish/timed/asks.ts).
  `CREATE TABLE IF NOT EXISTS publish_asks (
     id    TEXT PRIMARY KEY,
     rule  TEXT NOT NULL,
     state TEXT NOT NULL,
     at    INTEGER NOT NULL,
     body  TEXT NOT NULL
   )`,
];

/** `publish_builds.kept` of a build whose files are being deleted: 1 is whole, 0 gone. */
export const BUILD_GOING = 2;

const ready = new WeakSet<D1Database>();

export async function ensurePublishSchema(db: D1Database): Promise<void> {
  if (ready.has(db)) return;
  await db.prepare('CREATE TABLE IF NOT EXISTS _publish_schema (version INTEGER NOT NULL)').run();
  const row = await db
    .prepare('SELECT version FROM _publish_schema LIMIT 1')
    .first<{ version: number }>();
  const at = row?.version ?? 0;
  if (at < STEPS.length) {
    for (let step = at; step < STEPS.length; step++) await db.prepare(STEPS[step]!).run();
    await db.batch([
      db.prepare('DELETE FROM _publish_schema'),
      db.prepare('INSERT INTO _publish_schema (version) VALUES (?)').bind(STEPS.length),
    ]);
  }
  ready.add(db);
}

export async function metaGet(db: D1Database, key: string): Promise<string | null> {
  const row = await db
    .prepare('SELECT value FROM publish_meta WHERE key = ?')
    .bind(key)
    .first<{ value: string }>();
  return row?.value ?? null;
}

export async function metaSet(db: D1Database, key: string, value: string): Promise<void> {
  await db
    .prepare(
      'INSERT INTO publish_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    )
    .bind(key, value)
    .run();
}

export const metaDelete = (db: D1Database, ...keys: string[]): Promise<unknown> =>
  db
    .prepare('DELETE FROM publish_meta WHERE key IN (SELECT value FROM json_each(?))')
    .bind(JSON.stringify(keys))
    .run();

/** Every value kept under a key that starts with `prefix`. */
export async function metaUnder(db: D1Database, prefix: string): Promise<string[]> {
  const { results } = await db
    .prepare('SELECT value FROM publish_meta WHERE substr(key, 1, ?) = ?')
    .bind(prefix.length, prefix)
    .all<{ value: string }>();
  return results.map((r) => r.value);
}

export const metaDeleteUnder = (db: D1Database, prefix: string): Promise<unknown> =>
  db
    .prepare('DELETE FROM publish_meta WHERE substr(key, 1, ?) = ?')
    .bind(prefix.length, prefix)
    .run();

export type BuildRow = {
  id: string;
  at: number;
  by: string;
  by_name: string | null;
  kind: 'publish' | 'rollback';
  of_build: string | null;
  pages: number;
  bytes: number;
  manifest: string;
  kept: number;
  rule: string | null;
  timed: string | null;
};
