// A space's sync in its Durable Object's SQLite (liveworkspace/docs/specs/005-drive/drive.md "The service"):
// `drive_connection`, one row (the sealed refresh token, the folder, the page token, status, the Google account,
// back-off, pass progress), `drive_team`, one row (the space, who connected it, the folder's chosen name, why it
// paused), `drive_stopped`, one row while there is no connection (why the last one ended), and `drive_items`, one row
// per mirrored item and folder (DriveRow, plus the item's updatedAt last seen, for the Explorer's marks). `drive_failures` holds the items whose
// last write failed. `drive_picture` and `drive_picture_state` keep the last picture read from the index, so most
// passes read only what changed (picture.ts); `drive_picture_read` and `drive_picture_next` hold a whole read that
// spans passes, its lists' cursors and the pages read so far; `drive_picture_rechecks` the items the index's signal
// named (moved, or deleted for good), which the next read takes in on its own. Over a minimal SQL interface, so the
// tests run it on node:sqlite.
//
// A store that never held anything gets no schema from a read: reads check for the schema first, so a signal or a
// marks request for a space not connected writes nothing.
//
// An object made before syncs belonged to spaces has columns no new one is given (a switch of Google account, a push
// channel, the Picker, notices, a pause): `takeLeftovers` and `earlierPlanPause` are all that read them (move.ts).

import {
  isAppName,
  type Backoff,
  type DriveRow,
  type DriveRowKind,
  type DriveStatus,
  type DriveStoppedReason,
  type DriveTeamPauseReason,
  type MirrorFolder,
  type MirrorItem,
  type MirrorTrashed,
} from '@liveworkspace/drive';
import { PICTURE_LISTS, type Picture, type PictureList } from '../index-api';

export interface SqlCursor {
  toArray(): Record<string, unknown>[];
}

export interface Sql {
  exec(query: string, ...bindings: unknown[]): SqlCursor;
}

export type Connection = {
  // `team:<spaceId>`, or the account's id until a My Work sync is moved (move.ts).
  key: string;
  sealedRefresh: string;
  googleAccount: string;
  connectedAt: number;
  status: DriveStatus;
  rootId: string | null;
  rootName: string | null;
  pageToken: string | null;
  backoff: Backoff;
  // When the last pass ended (whatever its outcome), and the last that finished without an error.
  lastPassAt: number | null;
  lastSyncedAt: number | null;
  syncing: boolean;
  progress: { done: number; total: number } | null;
  // The next pass writes every changed item now (Check now).
  flushNext: boolean;
};

export type StoredRow = DriveRow & { seenUpdatedAt: number | null };

/** What of a sync is the space's: the space, the admin who connected it and their name then, the folder's chosen name,
 *  and why it paused. */
export type SpaceConnection = {
  teamId: string;
  connectedBy: string;
  connectedByName: string;
  folderName: string;
  pausedReason: DriveTeamPauseReason | null;
};

const SCHEMA = `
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
  backoff_level INTEGER NOT NULL DEFAULT 0,
  backoff_error_at INTEGER,
  last_pass_at INTEGER,
  last_synced_at INTEGER,
  syncing INTEGER NOT NULL DEFAULT 0,
  progress_done INTEGER,
  progress_total INTEGER,
  flush_next INTEGER NOT NULL DEFAULT 0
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
  reason TEXT NOT NULL
);
`;

// How many picture rows one statement writes or drops: one bound JSON array, far inside a value's size limit.
const PICTURE_ROWS_PER_STATEMENT = 500;

/** The last picture read (mirror/picture.ts): its live items and its Trash, by id. */
export type KeptPicture = { items: Map<string, MirrorItem>; trash: Map<string, MirrorTrashed> };
/** When it was read, and when last read whole (0: stale, the next read is whole). */
export type PictureState = { readAt: number; fullAt: number };
/** An item the index's signal named (moved, or deleted for good), and when the signal came. */
export type PictureRecheck = { id: string; at: number };
/** A whole read in progress (picture.ts): when it began, and where each list stands. */
export type PictureRead = {
  startedAt: number;
  lists: Record<PictureList, { cursor: string | null; done: boolean }>;
};

// Connection fields and their columns; `backoff` and `progress` span two columns each.
const COLUMNS = {
  key: 'person_id',
  sealedRefresh: 'sealed_refresh',
  googleAccount: 'google_account',
  connectedAt: 'connected_at',
  status: 'status',
  rootId: 'root_id',
  rootName: 'root_name',
  pageToken: 'page_token',
  lastPassAt: 'last_pass_at',
  lastSyncedAt: 'last_synced_at',
  syncing: 'syncing',
  flushNext: 'flush_next',
} as const satisfies Partial<Record<keyof Connection, string>>;

type Value = string | number | null;

const PAUSE_REASONS: readonly DriveTeamPauseReason[] = ['admin_left', 'revoked', 'plan', 'admin'];

/** What a My Work sync made before syncs belonged to spaces may still hold. */
export type Leftovers = {
  channelId: string | null;
  channelResource: string | null;
  pendingSealed: string | null;
};

const num = (v: unknown): number | null =>
  typeof v === 'number' ? v : v === null ? null : Number(v);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

function connectionOf(r: Record<string, unknown>): Connection {
  const done = num(r.progress_done);
  const total = num(r.progress_total);
  return {
    key: String(r.person_id),
    sealedRefresh: String(r.sealed_refresh),
    googleAccount: String(r.google_account),
    connectedAt: num(r.connected_at) ?? 0,
    status: (str(r.status) ?? 'ok') as DriveStatus,
    rootId: str(r.root_id),
    rootName: str(r.root_name),
    pageToken: str(r.page_token),
    backoff: { level: num(r.backoff_level) ?? 0, lastErrorAt: num(r.backoff_error_at) },
    lastPassAt: num(r.last_pass_at),
    lastSyncedAt: num(r.last_synced_at),
    syncing: Boolean(num(r.syncing)),
    progress: done !== null && total !== null ? { done, total } : null,
    flushNext: Boolean(num(r.flush_next)),
  };
}

function rowOf(r: Record<string, unknown>): StoredRow {
  const app = str(r.app);
  return {
    kind: r.kind === 'folder' ? 'folder' : 'item',
    id: String(r.id),
    app: isAppName(app) ? app : null,
    driveFileId: String(r.drive_file_id),
    name: String(r.name),
    parentId: str(r.parent_id),
    trashed: Boolean(num(r.trashed)),
    md5: str(r.md5),
    headRevisionId: str(r.head_revision_id),
    localName: String(r.local_name),
    mirroredUpdatedAt: num(r.mirrored_updated_at),
    contentWrittenAt: num(r.content_written_at),
    seenUpdatedAt: num(r.seen_updated_at),
  };
}

export class MirrorStore {
  private readonly sql: Sql;
  private ready = false;

  constructor(sql: Sql) {
    this.sql = sql;
  }

  private writable(): Sql {
    if (!this.ready) {
      for (const statement of SCHEMA.split(';')
        .map((s) => s.trim())
        .filter(Boolean))
        this.sql.exec(statement);
      this.ready = true;
    }
    return this.sql;
  }

  private readable(): Sql | null {
    if (this.ready) return this.sql;
    const found = this.sql
      .exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'drive_connection'")
      .toArray();
    return found.length > 0 ? this.writable() : null;
  }

  connection(): Connection | null {
    const sql = this.readable();
    const row = sql?.exec('SELECT * FROM drive_connection WHERE id = 1').toArray()[0];
    return row ? connectionOf(row) : null;
  }

  // Whether the connection's table has a column only an object made before syncs belonged to spaces does.
  private hasColumn(name: string): boolean {
    const columns = this.readable()?.exec('PRAGMA table_info(drive_connection)').toArray() ?? [];
    return columns.some((c) => c.name === name);
  }

  /** Whether an earlier My Work sync was paused for its plan, which it kept on the connection (move.ts). */
  earlierPlanPause(): boolean {
    if (!this.hasColumn('paused_reason')) return false;
    const row = this.readable()
      ?.exec('SELECT paused_reason FROM drive_connection WHERE id = 1')
      .toArray()[0];
    return row?.paused_reason === 'plan';
  }

  /** The push channel and the unanswered switch of Google account an earlier My Work sync left (move.ts), once: read,
   *  they are gone. Null when there is neither. */
  takeLeftovers(): Leftovers | null {
    if (!this.hasColumn('channel_id')) return null;
    const row = this.readable()
      ?.exec(
        'SELECT channel_id, channel_resource, pending_sealed FROM drive_connection WHERE id = 1',
      )
      .toArray()[0];
    if (!row || (row.channel_id === null && row.pending_sealed === null)) return null;
    this.readable()?.exec(
      `UPDATE drive_connection SET channel_id = NULL, channel_resource = NULL, channel_expires_at = NULL,
         pending_sealed = NULL, pending_account = NULL, pending_until = NULL WHERE id = 1`,
    );
    return {
      channelId: str(row.channel_id),
      channelResource: str(row.channel_resource),
      pendingSealed: str(row.pending_sealed),
    };
  }

  createConnection(input: {
    key: string;
    sealedRefresh: string;
    googleAccount: string;
    connectedAt: number;
  }): void {
    this.writable().exec(
      `INSERT INTO drive_connection (id, person_id, sealed_refresh, google_account, connected_at, status)
       VALUES (1, ?, ?, ?, ?, 'ok')`,
      input.key,
      input.sealedRefresh,
      input.googleAccount,
      input.connectedAt,
    );
  }

  updateConnection(patch: Partial<Connection>): void {
    const sets: string[] = [];
    const values: Value[] = [];
    for (const [field, value] of Object.entries(patch) as [keyof Connection, unknown][]) {
      if (field === 'backoff') {
        const b = value as Backoff;
        sets.push('backoff_level = ?', 'backoff_error_at = ?');
        values.push(b.level, b.lastErrorAt);
      } else if (field === 'progress') {
        const p = value as Connection['progress'];
        sets.push('progress_done = ?', 'progress_total = ?');
        values.push(p?.done ?? null, p?.total ?? null);
      } else {
        const column = (COLUMNS as Partial<Record<keyof Connection, string>>)[field];
        if (!column) continue;
        sets.push(`${column} = ?`);
        values.push(typeof value === 'boolean' ? Number(value) : (value as Value));
      }
    }
    if (sets.length === 0) return;
    const sql = this.readable();
    sql?.exec(`UPDATE drive_connection SET ${sets.join(', ')} WHERE id = 1`, ...values);
  }

  rows(): StoredRow[] {
    const sql = this.readable();
    return sql ? sql.exec('SELECT * FROM drive_items').toArray().map(rowOf) : [];
  }

  row(kind: DriveRowKind, id: string): StoredRow | null {
    const found = this.readable()
      ?.exec('SELECT * FROM drive_items WHERE kind = ? AND id = ?', kind, id)
      .toArray()[0];
    return found ? rowOf(found) : null;
  }

  /** Record a row. A row still naming the same Drive file (a file re-created) gives way. */
  putRow(row: DriveRow): void {
    const sql = this.writable();
    sql.exec(
      'DELETE FROM drive_items WHERE drive_file_id = ? AND NOT (kind = ? AND id = ?)',
      row.driveFileId,
      row.kind,
      row.id,
    );
    sql.exec(
      `INSERT INTO drive_items (kind, id, app, drive_file_id, name, parent_id, trashed, md5, head_revision_id,
         local_name, mirrored_updated_at, content_written_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (kind, id) DO UPDATE SET app = excluded.app, drive_file_id = excluded.drive_file_id,
         name = excluded.name, parent_id = excluded.parent_id, trashed = excluded.trashed, md5 = excluded.md5,
         head_revision_id = excluded.head_revision_id, local_name = excluded.local_name,
         mirrored_updated_at = excluded.mirrored_updated_at, content_written_at = excluded.content_written_at`,
      row.kind,
      row.id,
      row.app,
      row.driveFileId,
      row.name,
      row.parentId,
      Number(row.trashed),
      row.md5,
      row.headRevisionId,
      row.localName,
      row.mirroredUpdatedAt,
      row.contentWrittenAt,
    );
  }

  deleteRow(kind: DriveRowKind, id: string): void {
    this.readable()?.exec('DELETE FROM drive_items WHERE kind = ? AND id = ?', kind, id);
  }

  /** Each live item's updatedAt as this pass read it, for the marks; only rows whose value moved are written. */
  noteSeen(items: Iterable<{ id: string; updatedAt: number }>, rows: Map<string, StoredRow>): void {
    const sql = this.readable();
    if (!sql) return;
    for (const item of items) {
      const row = rows.get(item.id);
      if (!row || row.seenUpdatedAt === item.updatedAt) continue;
      sql.exec(
        "UPDATE drive_items SET seen_updated_at = ? WHERE kind = 'item' AND id = ?",
        item.updatedAt,
        item.id,
      );
    }
  }

  failures(): Set<string> {
    const sql = this.readable();
    return new Set(
      sql
        ? sql
            .exec('SELECT id FROM drive_failures')
            .toArray()
            .map((r) => String(r.id))
        : [],
    );
  }

  setFailed(id: string, failed: boolean, now: number): void {
    if (failed) {
      this.writable().exec(
        'INSERT INTO drive_failures (id, at) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET at = excluded.at',
        id,
        now,
      );
    } else {
      this.readable()?.exec('DELETE FROM drive_failures WHERE id = ?', id);
    }
  }

  pictureState(): PictureState | null {
    const row = this.readable()
      ?.exec('SELECT * FROM drive_picture_state WHERE id = 1')
      .toArray()[0];
    return row ? { readAt: num(row.read_at) ?? 0, fullAt: num(row.full_at) ?? 0 } : null;
  }

  keptPicture(): KeptPicture {
    const items = new Map<string, MirrorItem>();
    const trash = new Map<string, MirrorTrashed>();
    for (const r of this.readable()?.exec('SELECT * FROM drive_picture').toArray() ?? []) {
      const app = str(r.app);
      if (!isAppName(app)) continue;
      const id = String(r.id);
      const name = String(r.name);
      const trashedAt = num(r.trashed_at);
      if (trashedAt === null) {
        items.set(id, {
          id,
          app,
          name,
          folderId: str(r.folder_id),
          updatedAt: num(r.updated_at) ?? 0,
          createdAt: num(r.created_at) ?? 0,
        });
      } else {
        trash.set(id, { id, app, name, trashedAt });
      }
    }
    return { items, trash };
  }

  /** Keep a picture just read: only the rows that differ from the kept one (`kept`, when already read) are written. */
  keepPicture(
    picture: { items: readonly MirrorItem[]; trash: readonly MirrorTrashed[] },
    state: PictureState,
    kept: KeptPicture = this.keptPicture(),
  ): void {
    const sql = this.writable();
    const seen = new Set<string>();
    // The rows that differ, written PICTURE_ROWS_PER_STATEMENT to a statement (one JSON array bound).
    const puts: (string | number | null)[][] = [];
    const drops: string[] = [];
    const put = (row: {
      id: string;
      app: string;
      name: string;
      folderId: string | null;
      updatedAt: number;
      createdAt: number;
      trashedAt: number | null;
    }) =>
      puts.push([
        row.id,
        row.app,
        row.name,
        row.folderId,
        row.updatedAt,
        row.createdAt,
        row.trashedAt,
      ]);
    for (const item of picture.items) {
      seen.add(item.id);
      const was = kept.items.get(item.id);
      if (
        was &&
        was.app === item.app &&
        was.name === item.name &&
        was.folderId === item.folderId &&
        was.updatedAt === item.updatedAt &&
        was.createdAt === item.createdAt
      )
        continue;
      put({ ...item, trashedAt: null });
    }
    for (const t of picture.trash) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      const was = kept.trash.get(t.id);
      if (was && was.app === t.app && was.name === t.name && was.trashedAt === t.trashedAt)
        continue;
      put({ ...t, folderId: null, updatedAt: 0, createdAt: 0 });
    }
    for (const id of [...kept.items.keys(), ...kept.trash.keys()]) {
      if (!seen.has(id)) drops.push(id);
    }
    for (let i = 0; i < puts.length; i += PICTURE_ROWS_PER_STATEMENT) {
      sql.exec(
        `INSERT INTO drive_picture (id, app, name, folder_id, updated_at, created_at, trashed_at)
         SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'),
           json_extract(value, '$[3]'), json_extract(value, '$[4]'), json_extract(value, '$[5]'),
           json_extract(value, '$[6]')
         FROM json_each(?) WHERE true
         ON CONFLICT (id) DO UPDATE SET app = excluded.app, name = excluded.name, folder_id = excluded.folder_id,
           updated_at = excluded.updated_at, created_at = excluded.created_at, trashed_at = excluded.trashed_at`,
        JSON.stringify(puts.slice(i, i + PICTURE_ROWS_PER_STATEMENT)),
      );
    }
    for (let i = 0; i < drops.length; i += PICTURE_ROWS_PER_STATEMENT) {
      sql.exec(
        'DELETE FROM drive_picture WHERE id IN (SELECT value FROM json_each(?))',
        JSON.stringify(drops.slice(i, i + PICTURE_ROWS_PER_STATEMENT)),
      );
    }
    sql.exec(
      `INSERT INTO drive_picture_state (id, read_at, full_at) VALUES (1, ?, ?)
       ON CONFLICT (id) DO UPDATE SET read_at = excluded.read_at, full_at = excluded.full_at`,
      state.readAt,
      state.fullAt,
    );
  }

  /** The kept picture can't be trusted: the next is read whole, afresh (a read in progress is dropped). */
  stalePicture(): void {
    const sql = this.readable();
    if (!sql) return;
    sql.exec('UPDATE drive_picture_state SET full_at = 0 WHERE id = 1');
    this.endPictureRead(sql);
  }

  /** The whole read in progress, or null. */
  pictureRead(): PictureRead | null {
    const r = this.readable()?.exec('SELECT * FROM drive_picture_read WHERE id = 1').toArray()[0];
    if (!r) return null;
    const list = (name: PictureList) => ({
      cursor: str(r[`${name}_cursor`]),
      done: Boolean(num(r[`${name}_done`])),
    });
    return {
      startedAt: num(r.started_at) ?? 0,
      lists: { items: list('items'), folders: list('folders'), trash: list('trash') },
    };
  }

  /** Where a whole read stands, as one string (none: ''), so a pass can tell whether it moved one on. */
  pictureReadMark(): string {
    const read = this.pictureRead();
    return read ? JSON.stringify(read) : '';
  }

  /** Begin a whole read at `at`, nothing read yet. Every item named before it is dropped: each page it reads is
   *  later than they are, so it sees where they went. */
  startPictureRead(at: number): PictureRead {
    const sql = this.writable();
    this.endPictureRead(sql);
    sql.exec('DELETE FROM drive_picture_rechecks WHERE at <= ?', at);
    sql.exec('INSERT INTO drive_picture_read (id, started_at) VALUES (1, ?)', at);
    return this.pictureRead()!;
  }

  /** Items the index's signal named at `at`, kept until a read takes them in: at most `max` rows, as more than the
   *  read takes one by one is a whole read whichever they are. Named again, an item takes the later time. */
  addPictureRechecks(ids: readonly string[], at: number, max: number): void {
    const sql = this.writable();
    sql.exec(
      `INSERT INTO drive_picture_rechecks (id, at) SELECT value, ? FROM json_each(?) WHERE true
       ON CONFLICT (id) DO UPDATE SET at = excluded.at`,
      at,
      JSON.stringify(ids),
    );
    sql.exec(
      `DELETE FROM drive_picture_rechecks WHERE id NOT IN
         (SELECT id FROM drive_picture_rechecks ORDER BY at, id LIMIT ?)`,
      max,
    );
  }

  /** The items named and not yet read, oldest first. */
  pictureRechecks(): PictureRecheck[] {
    return (
      this.readable()
        ?.exec('SELECT id, at FROM drive_picture_rechecks ORDER BY at, id')
        .toArray() ?? []
    ).map((r) => ({ id: String(r.id), at: num(r.at) ?? 0 }));
  }

  /** Those a read took in: each only if not named again since (its time unchanged). */
  dropPictureRechecks(read: readonly PictureRecheck[]): void {
    const sql = this.readable();
    if (!sql || read.length === 0) return;
    sql.exec(
      `DELETE FROM drive_picture_rechecks WHERE EXISTS (SELECT 1 FROM json_each(?) AS r
         WHERE json_extract(r.value, '$.id') = drive_picture_rechecks.id
           AND json_extract(r.value, '$.at') = drive_picture_rechecks.at)`,
      JSON.stringify(read),
    );
  }

  /** One page of `list` read by the whole read that began at `startedAt`: its rows staged and its cursor moved on,
   *  together. False (nothing written) when that read is no longer the one in progress. */
  addPicturePage(
    startedAt: number,
    list: PictureList,
    rows: readonly { id: string }[],
    nextCursor: string | null,
  ): boolean {
    const sql = this.readable();
    if (!sql || this.pictureRead()?.startedAt !== startedAt) return false;
    for (let i = 0; i < rows.length; i += PICTURE_ROWS_PER_STATEMENT) {
      sql.exec(
        `INSERT INTO drive_picture_next (list, id, row)
         SELECT ?, json_extract(value, '$.id'), value FROM json_each(?) WHERE true
         ON CONFLICT (list, id) DO UPDATE SET row = excluded.row`,
        list,
        JSON.stringify(rows.slice(i, i + PICTURE_ROWS_PER_STATEMENT)),
      );
    }
    sql.exec(
      `UPDATE drive_picture_read SET ${list}_cursor = ?, ${list}_done = ? WHERE id = 1`,
      nextCursor,
      Number(nextCursor === null),
    );
    return true;
  }

  /** Every row the whole read in progress has staged, by list. */
  stagedPicture(): Picture {
    const picture: Picture = { items: [], folders: [], trash: [] };
    for (const r of this.readable()?.exec('SELECT list, row FROM drive_picture_next').toArray() ??
      []) {
      const list = String(r.list) as PictureList;
      if (!PICTURE_LISTS.includes(list)) continue;
      (picture[list] as (MirrorItem | MirrorFolder | MirrorTrashed)[]).push(
        JSON.parse(String(r.row)) as MirrorItem & MirrorFolder & MirrorTrashed,
      );
    }
    return picture;
  }

  /** Forget the whole read in progress and its staged pages. */
  endPictureRead(sql: Sql | null = this.readable()): void {
    sql?.exec('DELETE FROM drive_picture_read');
    sql?.exec('DELETE FROM drive_picture_next');
  }

  private forgetPicture(sql: Sql): void {
    sql.exec('DELETE FROM drive_picture');
    sql.exec('DELETE FROM drive_picture_state');
    sql.exec('DELETE FROM drive_picture_rechecks');
    this.endPictureRead(sql);
  }

  /** Forget every row (another Google account, a folder gone in Drive): the connection stays. */
  clearRows(): void {
    const sql = this.readable();
    if (!sql) return;
    sql.exec('DELETE FROM drive_items');
    sql.exec('DELETE FROM drive_failures');
    this.forgetPicture(sql);
  }

  /** Forget everything: it was disconnected, or stopped. */
  clearAll(): void {
    const sql = this.readable();
    if (!sql) return;
    sql.exec('DELETE FROM drive_items');
    sql.exec('DELETE FROM drive_failures');
    this.forgetPicture(sql);
    sql.exec('DELETE FROM drive_connection');
    sql.exec('DELETE FROM drive_team');
    sql.exec('DELETE FROM drive_stopped');
  }

  /** Why the last connection ended, when someone left rather than anyone disconnecting it, until the next. */
  stopped(): DriveStoppedReason | null {
    const row = this.readable()?.exec('SELECT reason FROM drive_stopped WHERE id = 1').toArray()[0];
    return row?.reason === 'left' || row?.reason === 'closed' ? row.reason : null;
  }

  setStopped(reason: DriveStoppedReason | null): void {
    if (reason === null) this.readable()?.exec('DELETE FROM drive_stopped');
    else
      this.writable().exec(
        `INSERT INTO drive_stopped (id, reason) VALUES (1, ?)
         ON CONFLICT (id) DO UPDATE SET reason = excluded.reason`,
        reason,
      );
  }

  /** The space's side of the connection, while there is one. */
  team(): SpaceConnection | null {
    const row = this.readable()?.exec('SELECT * FROM drive_team WHERE id = 1').toArray()[0];
    if (!row) return null;
    return {
      teamId: String(row.team_id),
      connectedBy: String(row.connected_by),
      connectedByName: String(row.connected_by_name),
      folderName: String(row.folder_name),
      pausedReason: PAUSE_REASONS.find((reason) => reason === row.paused_reason) ?? null,
    };
  }

  /** Who connected it, and its folder's name; a reconnect writes it again, unpaused. */
  setTeam(team: Omit<SpaceConnection, 'pausedReason'>): void {
    this.writable().exec(
      `INSERT INTO drive_team (id, team_id, connected_by, connected_by_name, folder_name, paused_reason)
       VALUES (1, ?, ?, ?, ?, NULL)
       ON CONFLICT (id) DO UPDATE SET team_id = excluded.team_id, connected_by = excluded.connected_by,
         connected_by_name = excluded.connected_by_name, folder_name = excluded.folder_name, paused_reason = NULL`,
      team.teamId,
      team.connectedBy,
      team.connectedByName,
      team.folderName,
    );
  }

  updateTeam(patch: {
    connectedByName?: string;
    folderName?: string;
    pausedReason?: DriveTeamPauseReason | null;
  }): void {
    const sql = this.readable();
    if (!sql) return;
    if (patch.connectedByName !== undefined)
      sql.exec('UPDATE drive_team SET connected_by_name = ? WHERE id = 1', patch.connectedByName);
    if (patch.folderName !== undefined)
      sql.exec('UPDATE drive_team SET folder_name = ? WHERE id = 1', patch.folderName);
    if (patch.pausedReason !== undefined)
      sql.exec('UPDATE drive_team SET paused_reason = ? WHERE id = 1', patch.pausedReason);
  }
}
