// The site registry's tables (docs/specs/040-publishing/blueprints/publish-api.md "SiteRegistry tables"), made and
// brought up to date by registry-core.ts's ensure().

// Columns added to a table after it was first made: `CREATE TABLE IF NOT EXISTS` never adds them to a registry that
// already has the table, so ensure() adds each one missing (the registry's own SQLite, no D1 migration).
export const ADDED_COLUMNS: { table: string; column: string; ddl: string }[] = [
  { table: 'domains', column: 'added_at', ddl: 'added_at INTEGER' },
  { table: 'domains', column: 'verified_at', ddl: 'verified_at INTEGER' },
  { table: 'sites', column: 'trashed_live', ddl: 'trashed_live INTEGER NOT NULL DEFAULT 0' },
  { table: 'sites', column: 'files_from', ddl: 'files_from INTEGER' },
  { table: 'sites', column: 'clearing', ddl: 'clearing INTEGER NOT NULL DEFAULT 0' },
  { table: 'moderation', column: 'kind', ddl: 'kind TEXT' },
  { table: 'moderation', column: 'owed', ddl: 'owed INTEGER NOT NULL DEFAULT 0' },
  { table: 'moderation', column: 'busy_until', ddl: 'busy_until INTEGER' },
  { table: 'moderation', column: 'had_domain', ddl: 'had_domain INTEGER NOT NULL DEFAULT 0' },
];

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS names (
  name        TEXT PRIMARY KEY,
  site_id     TEXT NOT NULL,
  state       TEXT NOT NULL CHECK (state IN ('active', 'held')),
  held_until  INTEGER,
  redirect_to TEXT
);
CREATE INDEX IF NOT EXISTS names_by_site ON names (site_id);
CREATE TABLE IF NOT EXISTS domains (
  hostname   TEXT PRIMARY KEY,
  site_id    TEXT NOT NULL UNIQUE,
  cf_id      TEXT,
  status     TEXT NOT NULL,
  detail     TEXT,
  records    TEXT,
  checked_at INTEGER,
  added_at   INTEGER,
  verified_at INTEGER
);
CREATE TABLE IF NOT EXISTS sites (
  site_id        TEXT PRIMARY KEY,
  owner          TEXT NOT NULL,
  state          TEXT NOT NULL,
  build_id       TEXT,
  name           TEXT,
  primary_host   TEXT,
  free           INTEGER NOT NULL DEFAULT 1,
  show_badge     INTEGER NOT NULL DEFAULT 1,
  frame_origins  TEXT,
  version        INTEGER NOT NULL DEFAULT 0,
  updated_at     INTEGER NOT NULL,
  unpublished_at INTEGER,
  trashed_live   INTEGER NOT NULL DEFAULT 0,
  files_from     INTEGER,
  clearing       INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS left_hostnames (
  cf_id   TEXT PRIMARY KEY,
  site_id TEXT NOT NULL,
  at      INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reports (
  id      TEXT PRIMARY KEY,
  site_id TEXT NOT NULL,
  reason  TEXT NOT NULL,
  note    TEXT,
  email   TEXT,
  network TEXT NOT NULL,
  at      INTEGER NOT NULL,
  UNIQUE (site_id, network)
);
CREATE INDEX IF NOT EXISTS reports_by_network ON reports (network, at);
CREATE INDEX IF NOT EXISTS reports_by_at ON reports (at);
CREATE TABLE IF NOT EXISTS moderation (
  id      INTEGER PRIMARY KEY,
  site_id TEXT NOT NULL,
  action  TEXT NOT NULL,
  reason  TEXT,
  by      TEXT NOT NULL,
  at      INTEGER NOT NULL,
  kind       TEXT,
  owed       INTEGER NOT NULL DEFAULT 0,
  busy_until INTEGER,
  had_domain INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS moderation_by_site ON moderation (site_id);
`;
