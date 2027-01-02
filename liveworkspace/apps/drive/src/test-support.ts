// What the service's tests share: node:sqlite behind the object's SQL, an in-memory index holding one space, the
// apps' doors, a clock and an alarm, and the fake Google, wired into a Mirror exactly as the Durable Object wires the
// real ones. Not a `.test.ts` file, so vitest doesn't collect it.

import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { assertD1Compound } from '@liveworkspace/api-kit/d1-compound-guard';
import { assertD1LikePatterns } from '@liveworkspace/api-kit/d1-like-guard';
import {
  APP_FILE_FORMATS,
  bytesToBase64Url,
  type AppName,
  type MirrorApp,
  type MirrorFolder,
  type MirrorItem,
} from '@liveworkspace/drive';
import { fakePngBase64Url, FakeGoogle } from '@liveworkspace/drive/fake-google';
import { importDriveKey, openRefreshToken, sealRefreshToken } from '@liveworkspace/drive/server';
import { IndexError } from '@liveworkspace/index-client';
import type { AppDoors, ImportAnswer } from './app-doors';
import type { UploadedFiles } from './uploaded-files';
import type {
  IndexApi,
  Picture,
  SpaceAccess,
  SpaceChange,
  SpaceDriveAudit,
  SpaceIndex,
  SpaceStanding,
} from './index-api';
import type { MirrorDeps, Scheduler } from './mirror/context';
import type { Charge } from './mirror/meter';
import { Mirror } from './mirror/mirror';
import { SubrequestMeter } from './mirror/meter';
import { MirrorStore, type Sql } from './mirror/store';
import { spaceKey } from './mirror/team';

export const ORIGIN = 'https://lw.test';
export const PERSON = 'user_ada';
/** The space the harness connects unless told otherwise: PERSON's own My Work. */
export const SPACE = `my_${PERSON}`;
export const KEY = spaceKey(SPACE);
export const FOLDER = 'My Work (liveworkspace)';
export const GOOGLE_USER = 'ada-google';
export const TOKEN_KEY = bytesToBase64Url(new Uint8Array(32).fill(7));
export const REDIRECT_URI = `${ORIGIN}/drive/connected`;

// A Durable Object's SQLite, like D1, refuses a statement with more than 100 bound parameters (node:sqlite allows
// 32,766), so a query that binds per item could pass here and fail in production.
const DO_BOUND_PARAMETERS_MAX = 100;

export function nodeSql(db = new DatabaseSync(':memory:')): Sql {
  return {
    exec(query, ...bindings) {
      assertD1Compound(query);
      assertD1LikePatterns(query, bindings);
      if (bindings.length > DO_BOUND_PARAMETERS_MAX) {
        throw new Error('too many SQL variables: SQLITE_ERROR');
      }
      const statement = db.prepare(query);
      const args = bindings.map((b) => (typeof b === 'boolean' ? Number(b) : b) as SQLInputValue);
      if (statement.columns().length === 0) {
        statement.run(...args);
        return { toArray: () => [] };
      }
      const rows = statement.all(...args).map((row) => ({ ...row }));
      return { toArray: () => rows };
    },
  };
}

export class Clock {
  t = Date.parse('2026-10-25T10:00:00Z');
  now = () => this.t;
  advance(ms: number) {
    this.t += ms;
  }
}

class FakeAlarm implements Scheduler {
  at: number | null = null;
  async getAlarm() {
    return this.at;
  }
  async setAlarm(at: number) {
    this.at = at;
  }
  async deleteAlarm() {
    this.at = null;
  }
}

type IndexItem = MirrorItem & { trashedAt: number | null };

/** The index holding one space's work: its items, folders and Trash, and who is in it and runs it. */
class FakeIndex implements IndexApi {
  items = new Map<string, IndexItem>();
  folders = new Map<string, MirrorFolder>();
  // Requests the real index would have answered (each list page, item and flag).
  requests = 0;
  // The rows those list pages and item reads carried, and how many pictures were read whole.
  rowsRead = 0;
  wholeReads = 0;
  // Rows to a list page (the real index's LIST_LIMIT_MAX); a test makes it smaller for a picture of many pages.
  pageSize = 200;
  // Who runs each space now, and who is only a member of it (accounts' answers; `adminsUnknown` when it can't say);
  // PERSON runs their own My Work. People's names, each space's flag, the changes sent to it, and whom each read acted as.
  admins = new Map<string, Set<string>>([[SPACE, new Set([PERSON])]]);
  members = new Map<string, Set<string>>();
  adminsUnknown = false;
  // Whether each space's tier has the sync: every one unless set here, as with Pro off; null for a tier the index
  // couldn't learn.
  included = new Map<string, boolean | null>();
  names = new Map<string, string>([[PERSON, 'Ada Lovelace']]);
  flags = new Map<string, boolean>();
  audit: ({ space: string; change: SpaceChange } & SpaceDriveAudit)[] = [];
  readsAs: { space: string; adminId: string }[] = [];
  // The index can't be reached for its flags.
  flagsDown = false;
  private readonly clock: Clock;
  private seq = 0;

  constructor(clock: Clock) {
    this.clock = clock;
  }

  addItem(input: Partial<IndexItem> & { name: string; app?: MirrorApp }): IndexItem {
    const now = this.clock.now();
    const item: IndexItem = {
      id: input.id ?? `item${++this.seq}`,
      app: input.app ?? 'livediagram',
      name: input.name,
      folderId: input.folderId ?? null,
      updatedAt: input.updatedAt ?? now,
      createdAt: input.createdAt ?? now + this.seq,
      trashedAt: input.trashedAt ?? null,
    };
    this.items.set(item.id, item);
    return item;
  }

  addFolder(
    name: string,
    parentId: string | null = null,
    id = `folder${++this.seq}`,
  ): MirrorFolder {
    const folder = { id, name, parentId, updatedAt: this.clock.now() };
    this.folders.set(id, folder);
    return folder;
  }

  edit(id: string, patch: Partial<IndexItem>) {
    const item = this.item(id);
    this.items.set(id, { ...item, ...patch, updatedAt: patch.updatedAt ?? this.clock.now() });
  }

  private item(id: string): IndexItem {
    const item = this.items.get(id);
    if (!item) throw new IndexError(404, 'not_found');
    return item;
  }

  private folder(id: string): MirrorFolder {
    const folder = this.folders.get(id);
    if (!folder) throw new IndexError(404, 'not_found');
    return folder;
  }

  picture(): Picture {
    const live = [...this.items.values()].filter((i) => i.trashedAt === null);
    const trashed = [...this.items.values()].filter((i) => i.trashedAt !== null);
    return {
      items: live.map(({ trashedAt: _t, ...i }) => i),
      folders: [...this.folders.values()].map((f) => ({ ...f })),
      trash: trashed.map((i) => ({ id: i.id, app: i.app, name: i.name, trashedAt: i.trashedAt! })),
    };
  }

  // Deleting a folder moves its contents to its parent, as the index does.
  deleteFolderHere(id: string) {
    const folder = this.folder(id);
    for (const item of this.items.values())
      if (item.folderId === id) item.folderId = folder.parentId;
    for (const f of this.folders.values()) if (f.parentId === id) f.parentId = folder.parentId;
    this.folders.delete(id);
  }

  // Each call charged as the real index's requests are: one per list page (LIST_LIMIT_MAX a page) or item.
  forSpace(space: string, adminId: string, meter?: Charge): SpaceIndex {
    this.readsAs.push({ space, adminId });
    // A picture's three lists, each page charged as one request and each row as one read.
    const read = (picture: Picture): Picture => {
      const pages = (n: number) => Math.max(1, Math.ceil(n / this.pageSize));
      const count =
        pages(picture.items.length) + pages(picture.folders.length) + pages(picture.trash.length);
      meter?.charge(count);
      this.requests += count;
      this.rowsRead += picture.items.length + picture.folders.length + picture.trash.length;
      return picture;
    };
    return {
      picture: async () => {
        this.wholeReads += 1;
        return read(this.picture());
      },
      // As the index's `since` filter: live items whose updatedAt is at or after it.
      changedSince: async (since) => {
        const picture = this.picture();
        return read({ ...picture, items: picture.items.filter((i) => i.updatedAt >= since) });
      },
      // Keyset-paged as the index's lists are: items by updatedAt, the Trash by trashedAt, folders by id, newest
      // first, ties by id; the cursor is the last row's key, so a row added or removed shifts no other.
      picturePage: async (list, cursor) => {
        meter?.charge();
        this.requests += 1;
        if (list === 'items' && cursor === null) this.wholeReads += 1;
        const picture = this.picture();
        const keyOf = (row: { id: string; updatedAt?: number; trashedAt?: number }) =>
          list === 'items' ? row.updatedAt! : list === 'trash' ? row.trashedAt! : 0;
        const rows = (picture[list] as { id: string }[])
          .map((row) => ({ row, key: [keyOf(row), row.id] as const }))
          .sort((a, b) => b.key[0] - a.key[0] || (a.key[1] < b.key[1] ? 1 : -1));
        const after = cursor ? (JSON.parse(cursor) as [number, string]) : null;
        const left = after
          ? rows.filter(
              ({ key }) => key[0] < after[0] || (key[0] === after[0] && key[1] < after[1]),
            )
          : rows;
        const page = left.slice(0, this.pageSize);
        this.rowsRead += page.length;
        const out: Picture = { items: [], folders: [], trash: [] };
        (out[list] as unknown[]) = page.map(({ row }) => row);
        const last = page.at(-1);
        return {
          picture: out,
          nextCursor: left.length > this.pageSize && last ? JSON.stringify(last.key) : null,
        };
      },
      readItem: async (id) => {
        meter?.charge();
        this.requests += 1;
        this.rowsRead += 1;
        const item = this.items.get(id);
        if (!item || item.trashedAt !== null) return null;
        const { trashedAt: _t, ...live } = item;
        return live;
      },
    };
  }

  async spaceStanding(space: string, personId: string, meter?: Charge): Promise<SpaceStanding> {
    meter?.charge();
    this.requests += 1;
    const included = this.included.has(space) ? this.included.get(space)! : true;
    const mirrored = this.flags.get(space) ?? false;
    if (this.adminsUnknown) return { admin: null, member: null, included, mirrored };
    const admin = this.admins.get(space)?.has(personId) ?? false;
    const member = admin || (this.members.get(space)?.has(personId) ?? false);
    return { admin, member, included, mirrored };
  }

  async spaceAccess(space: string, personId: string): Promise<SpaceAccess> {
    return {
      ...(await this.spaceStanding(space, personId)),
      name: this.names.get(personId) ?? null,
    };
  }

  async setSpaceMirrored(space: string, change: SpaceChange, audit: SpaceDriveAudit) {
    if (this.flagsDown) throw new Error('index down');
    this.audit.push({ space, change, ...audit });
    if (change === 'connected' || change === 'noted') this.flags.set(space, true);
    if (change === 'disconnected' || change === 'stopped') this.flags.set(space, false);
  }

  async mirroredAmong(spaces: readonly string[]): Promise<string[] | null> {
    return this.flagsDown ? null : spaces.filter((space) => this.flags.get(space));
  }
}

export const envelopeOf = (item: { app: AppName; name: string }, version: number) =>
  JSON.stringify({
    kind: APP_FILE_FORMATS[item.app].kind,
    schemaVersion: 1,
    exportedAt: version,
    name: item.name,
  });

/** Each app's doors over the fake index: the file is the item's envelope at its updatedAt. */
class FakeDoors implements AppDoors {
  exports: string[] = [];
  imports: { app: AppName; owner: string; name: string; file: string }[] = [];
  missing = new Set<string>();
  requests = 0;
  svg: string | null = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>';
  private readonly index: FakeIndex;

  constructor(index: FakeIndex) {
    this.index = index;
  }

  async exportFile(app: AppName, itemId: string) {
    this.requests += 1;
    this.exports.push(itemId);
    const item = this.index.items.get(itemId);
    if (!item || this.missing.has(itemId)) return null;
    return { body: envelopeOf({ app, name: item.name }, item.updatedAt), version: item.updatedAt };
  }

  async exportSvg() {
    this.requests += 1;
    return this.svg;
  }

  async importFile(
    app: AppName,
    input: { owner: string; name: string; file: string },
  ): Promise<ImportAnswer> {
    this.requests += 1;
    this.imports.push({ app, owner: input.owner, name: input.name, file: input.file });
    return { ok: true, id: this.index.addItem({ name: input.name, app }).id };
  }

  itemUrl(app: AppName, itemId: string) {
    return `https://${app}.test/item/${itemId}`;
  }
}

// The connection's table as it was before syncs belonged to spaces: an account's own, both ways.
const EARLIER_TABLE = `CREATE TABLE drive_connection (
  id INTEGER PRIMARY KEY CHECK (id = 1), person_id TEXT NOT NULL, sealed_refresh TEXT NOT NULL,
  google_account TEXT NOT NULL, connected_at INTEGER NOT NULL, status TEXT NOT NULL, root_id TEXT, root_name TEXT,
  page_token TEXT, pending_sealed TEXT, pending_account TEXT, pending_until INTEGER, channel_id TEXT,
  channel_resource TEXT, channel_expires_at INTEGER, channel_failed_at INTEGER,
  backoff_level INTEGER NOT NULL DEFAULT 0, backoff_error_at INTEGER, last_pass_at INTEGER, last_synced_at INTEGER,
  syncing INTEGER NOT NULL DEFAULT 0, progress_done INTEGER, progress_total INTEGER,
  flush_next INTEGER NOT NULL DEFAULT 0, picker_window_start INTEGER, picker_count INTEGER NOT NULL DEFAULT 0,
  paused_reason TEXT)`;
const EARLIER_ITEMS = `CREATE TABLE drive_items (
  kind TEXT NOT NULL, id TEXT NOT NULL, app TEXT, drive_file_id TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  parent_id TEXT, trashed INTEGER NOT NULL, md5 TEXT, head_revision_id TEXT, local_name TEXT NOT NULL,
  mirrored_updated_at INTEGER, content_written_at INTEGER, notice TEXT, notice_parent_id TEXT,
  seen_updated_at INTEGER, PRIMARY KEY (kind, id))`;

export function harness(options: { budget?: number } = {}) {
  const clock = new Clock();
  const google = new FakeGoogle({ now: clock.now });
  // Every request the mirror makes, counted at the fakes apart from its own meter, and the meters it made.
  let googleRequests = 0;
  // Awaited before Google hears a request: a test holds one on its way.
  let beforeGoogle: ((url: string) => Promise<void>) | null = null;
  const googleFetch: typeof fetch = async (input, init) => {
    googleRequests += 1;
    await beforeGoogle?.(String(input instanceof Request ? input.url : input));
    return google.fetch(input, init);
  };
  const meters: SubrequestMeter[] = [];
  // Each new meter's budget; a test can change it between passes.
  let budget = options.budget;
  const index = new FakeIndex(clock);
  const doors = new FakeDoors(index);
  // The uploaded files' bytes by item, as the media service gives them.
  const uploaded = new Map<string, { text: string; mimeType: string }>();
  const opened: { space: string; adminId: string; id: string }[] = [];
  const uploads: UploadedFiles = {
    open: async (space, id) => {
      opened.push({ space: space.id, adminId: space.adminId, id });
      const file = uploaded.get(id);
      if (!file) return null;
      const bytes = new TextEncoder().encode(file.text);
      return { stream: new Blob([bytes]).stream(), size: bytes.length, mimeType: file.mimeType };
    },
  };
  const alarm = new FakeAlarm();
  const sql = nodeSql();
  const store = new MirrorStore(sql);
  const depsOf = (from: MirrorStore): MirrorDeps => ({
    store: from,
    scheduler: alarm,
    google: {
      clientId: 'client',
      clientSecret: 'secret',
      baseUrl: 'https://google.test',
      fetch: googleFetch,
    },
    tokenKey: TOKEN_KEY,
    origin: ORIGIN,
    environment: 'development',
    index,
    doors,
    files: uploads,
    rasterise: async () => fakePngBase64Url(440),
    now: clock.now,
    newMeter: () => {
      const meter = new SubrequestMeter(budget);
      meters.push(meter);
      return meter;
    },
  });
  let mirror = new Mirror(depsOf(store));
  let current = store;
  const wake = () => {
    current = new MirrorStore(sql);
    mirror = new Mirror(depsOf(current));
    return mirror;
  };
  const requests = () => googleRequests + index.requests + doors.requests + opened.length;

  async function connect(user = GOOGLE_USER) {
    const admin = { id: PERSON, name: 'Ada Lovelace' };
    return mirror.connect(KEY, admin, google.consent(user), REDIRECT_URI, FOLDER);
  }

  /** What `connect` and its passes made, put back as an account's own sync was before syncs belonged to spaces: the old
   *  tables, the token sealed to the account, the folder tagged `lwRoot` and no file naming a space. */
  async function asEarlier(patch: Record<string, string | number | null> = {}) {
    const [connection] = sql.exec('SELECT * FROM drive_connection').toArray();
    const items = sql.exec('SELECT * FROM drive_items').toArray();
    const key = (await importDriveKey(TOKEN_KEY))!;
    const refresh = await openRefreshToken(key, KEY, String(connection!.sealed_refresh));
    const sealed = await sealRefreshToken(key, PERSON, refresh!);
    for (const table of ['drive_connection', 'drive_items', 'drive_team', 'drive_stopped'])
      sql.exec(`DROP TABLE ${table}`);
    sql.exec(EARLIER_TABLE);
    sql.exec(EARLIER_ITEMS);
    const insert = (table: string, row: Record<string, unknown>) =>
      sql.exec(
        `INSERT INTO ${table} (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row)
          .map(() => '?')
          .join(', ')})`,
        ...Object.values(row),
      );
    insert('drive_connection', {
      ...connection,
      person_id: PERSON,
      sealed_refresh: sealed,
      ...patch,
    });
    for (const item of items) insert('drive_items', item);
    for (const file of google.appFiles(GOOGLE_USER)) {
      delete file.appProperties.lwTeam;
      if (file.appProperties.lwTeamRoot) {
        delete file.appProperties.lwTeamRoot;
        delete file.appProperties.lwOrigin;
        file.appProperties.lwRoot = ORIGIN;
      }
    }
    index.flags.clear();
    index.audit = [];
    // A fresh object over the same storage, as a deploy makes it.
    return wake();
  }

  /** Every alarm due by now, in turn (a batched pass continues straight away). */
  // How many alarms ran, and the most requests one of them made, counted at the fakes.
  let alarms = 0;
  let alarmPeak = 0;
  async function runDue(limit = 20) {
    for (let i = 0; i < limit && alarm.at !== null; i++) {
      const wait = alarm.at - clock.now();
      // A batch's continuation runs straight away; anything later waits for the test to move the clock.
      if (wait > 1000) break;
      if (wait > 0) clock.advance(wait);
      alarm.at = null;
      const before = requests();
      await mirror.alarm();
      alarms += 1;
      alarmPeak = Math.max(alarmPeak, requests() - before);
    }
  }

  /** A pass now, whatever the alarm says. */
  async function pass() {
    alarm.at = clock.now();
    await runDue();
  }

  const files = () => google.appFiles(GOOGLE_USER);
  const fileOf = (itemId: string) => files().find((f) => f.appProperties.lwItemId === itemId);
  const folderFileOf = (folderId: string) =>
    files().find((f) => f.appProperties.lwFolderId === folderId);

  return {
    clock,
    google,
    index,
    uploaded,
    opened,
    doors,
    alarm,
    sql,
    get store() {
      return current;
    },
    get mirror() {
      return mirror;
    },
    wake,
    asEarlier,
    holdGoogle: (hold: (url: string) => Promise<void>) => {
      beforeGoogle = hold;
    },
    meters,
    setBudget: (next: number | undefined) => {
      budget = next;
    },
    alarmStats: () => ({ alarms, peak: alarmPeak }),
    resetAlarmStats: () => {
      alarms = 0;
      alarmPeak = 0;
    },
    connect,
    runDue,
    pass,
    files,
    fileOf,
    folderFileOf,
  };
}

export type Harness = ReturnType<typeof harness>;
