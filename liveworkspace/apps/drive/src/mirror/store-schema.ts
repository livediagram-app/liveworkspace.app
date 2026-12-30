// The tables of a space's sync in its Durable Object's SQLite (store.ts says what each holds), made on first write.
//
// Kept for a rollback, never read or written on an object made with them: `notice` and `notice_parent_id` of drive_items,
// and `pending_*`, `channel_*` and `picker_*` of drive_connection. The Worker before syncs belonged to spaces writes
// them, so on tables without them it would upload a file, fail to record it and upload it again every pass, and could not
// reconnect. They can go from here once a rollback to it is out of the question: when a release after this one has been
// live in production for two weeks. An object that has them keeps them (CREATE TABLE IF NOT EXISTS), which harms nothing.
// `paused_reason` of drive_connection is not here: that Worker adds it itself. rollback.test.ts runs its statements.

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS drive_connection (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  person_id TEXT NOT NULL,
  sealed_refresh TEXT NOT NULL,
  google_account TEXT NOT NULL,
  connected_at INTEGER NOT NULL,
  status TEXT NOT NULL,
  root_id TEXT,
  root_name TEXT,
  page_token TEXT,
  pending_sealed TEXT,
  pending_account TEXT,
  pending_until INTEGER,
  channel_id TEXT,
  channel_resource TEXT,
  channel_expires_at INTEGER,
  channel_failed_at INTEGER,
  backoff_level INTEGER NOT NULL DEFAULT 0,
  backoff_error_at INTEGER,
  last_pass_at INTEGER,
  last_synced_at INTEGER,
  syncing INTEGER NOT NULL DEFAULT 0,
  progress_done INTEGER,
  progress_total INTEGER,
  flush_next INTEGER NOT NULL DEFAULT 0,
  picker_window_start INTEGER,
  picker_count INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS drive_items (
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  app TEXT,
  drive_file_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  parent_id TEXT,
  trashed INTEGER NOT NULL,
  md5 TEXT,
  head_revision_id TEXT,
  local_name TEXT NOT NULL,
  mirrored_updated_at INTEGER,
  content_written_at INTEGER,
  notice TEXT,
  notice_parent_id TEXT,
  seen_updated_at INTEGER,
  PRIMARY KEY (kind, id)
);
CREATE TABLE IF NOT EXISTS drive_failures (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS drive_picture (
  id TEXT PRIMARY KEY,
  app TEXT NOT NULL,
  name TEXT NOT NULL,
  folder_id TEXT,
  updated_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  trashed_at INTEGER
);
CREATE TABLE IF NOT EXISTS drive_picture_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  read_at INTEGER NOT NULL,
  full_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS drive_picture_read (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  started_at INTEGER NOT NULL,
  items_cursor TEXT,
  items_done INTEGER NOT NULL DEFAULT 0,
  folders_cursor TEXT,
  folders_done INTEGER NOT NULL DEFAULT 0,
  trash_cursor TEXT,
  trash_done INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS drive_picture_next (
  list TEXT NOT NULL,
  id TEXT NOT NULL,
  row TEXT NOT NULL,
  PRIMARY KEY (list, id)
);
CREATE TABLE IF NOT EXISTS drive_picture_rechecks (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS drive_team (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  team_id TEXT NOT NULL,
  connected_by TEXT NOT NULL,
  connected_by_name TEXT NOT NULL,
  folder_name TEXT NOT NULL,
  paused_reason TEXT
);
CREATE TABLE IF NOT EXISTS drive_stopped (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  reason TEXT NOT NULL,
  leaving TEXT,
  folder_name TEXT
);
`;
