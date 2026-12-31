// The Worker rolled back over objects this one made (liveworkspace/docs/specs/005-drive/drive.md "While a deploy is under
// way"): every statement the Worker before syncs belonged to spaces writes with (its store.ts, as deployed) runs on a new
// object's tables. One that failed would upload a file and never record it, so upload it again every pass.
import { beforeEach, describe, expect, it } from 'vitest';
import { nodeSql } from '../test-support';
import { MirrorStore, type Sql } from './store';

let sql: Sql;
let store: MirrorStore;

beforeEach(() => {
  sql = nodeSql();
  store = new MirrorStore(sql);
  // A new object, connected, with one file mirrored.
  store.createConnection({
    key: 'team:team_1',
    sealedRefresh: 'sealed',
    googleAccount: 'g',
    connectedAt: 1,
  });
  store.setTeam({ teamId: 'team_1', connectedBy: 'a', connectedByName: 'A', folderName: 'F' });
});

// The earlier Worker's columns of `drive_connection`, each one its `updateConnection` may set.
const EARLIER_CONNECTION_COLUMNS = [
  'person_id',
  'sealed_refresh',
  'google_account',
  'connected_at',
  'status',
  'root_id',
  'root_name',
  'page_token',
  'pending_sealed',
  'pending_account',
  'pending_until',
  'channel_id',
  'channel_resource',
  'channel_expires_at',
  'channel_failed_at',
  'backoff_level',
  'backoff_error_at',
  'last_pass_at',
  'last_synced_at',
  'syncing',
  'progress_done',
  'progress_total',
  'flush_next',
  'picker_window_start',
  'picker_count',
  'paused_reason',
];

// What it does to a table it finds, before anything else (`ADDED_CONNECTION_COLUMNS`).
function earlierOpens() {
  const have = sql
    .exec('PRAGMA table_info(drive_connection)')
    .toArray()
    .map((c) => c.name);
  if (!have.includes('paused_reason'))
    sql.exec('ALTER TABLE drive_connection ADD COLUMN paused_reason TEXT');
}

const EARLIER_PUT_ROW = `INSERT INTO drive_items (kind, id, app, drive_file_id, name, parent_id, trashed, md5, head_revision_id,
     local_name, mirrored_updated_at, content_written_at, notice, notice_parent_id)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
   ON CONFLICT (kind, id) DO UPDATE SET app = excluded.app, drive_file_id = excluded.drive_file_id,
     name = excluded.name, parent_id = excluded.parent_id, trashed = excluded.trashed, md5 = excluded.md5,
     head_revision_id = excluded.head_revision_id, local_name = excluded.local_name,
     mirrored_updated_at = excluded.mirrored_updated_at, content_written_at = excluded.content_written_at,
     notice = excluded.notice, notice_parent_id = excluded.notice_parent_id`;

describe('the earlier Worker on a new object', () => {
  it('records a file it uploaded, and this Worker reads that row as its own after', () => {
    earlierOpens();
    const row = [
      'item',
      'i1',
      'livediagram',
      'f1',
      'A.livediagram',
      'root',
      0,
      'm',
      'r',
      'A',
      5,
      6,
    ];
    sql.exec(EARLIER_PUT_ROW, ...row, null, null);
    sql.exec(EARLIER_PUT_ROW, ...row, 'unseen_folder', 'elsewhere');
    expect(new MirrorStore(sql).row('item', 'i1')).toMatchObject({ driveFileId: 'f1', md5: 'm' });
    // And this one still writes over it.
    const mine = store.row('item', 'i1')!;
    store.putRow({ ...mine, name: 'B.livediagram' });
    expect(store.row('item', 'i1')!.name).toBe('B.livediagram');
  });

  // A team's reconnect clears `pending_*`; a My Work's connect writes `channel_*`.
  it('sets every column of the connection it knows', () => {
    earlierOpens();
    for (const column of EARLIER_CONNECTION_COLUMNS)
      expect(() =>
        sql.exec(`UPDATE drive_connection SET ${column} = ${column} WHERE id = 1`),
      ).not.toThrow();
  });

  it('writes everything else it writes', () => {
    const statements: [string, ...unknown[]][] = [
      ['DELETE FROM drive_connection'],
      [
        `INSERT INTO drive_connection (id, person_id, sealed_refresh, google_account, connected_at, status)
         VALUES (1, ?, ?, ?, ?, 'ok')`,
        'user_a',
        's',
        'g',
        1,
      ],
      ["UPDATE drive_items SET seen_updated_at = ? WHERE kind = 'item' AND id = ?", 1, 'i1'],
      [
        'DELETE FROM drive_items WHERE drive_file_id = ? AND NOT (kind = ? AND id = ?)',
        'f',
        'k',
        'i',
      ],
      [
        'INSERT INTO drive_failures (id, at) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET at = excluded.at',
        'i1',
        1,
      ],
      [
        `INSERT INTO drive_picture (id, app, name, folder_id, updated_at, created_at, trashed_at)
         SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'),
           json_extract(value, '$[3]'), json_extract(value, '$[4]'), json_extract(value, '$[5]'),
           json_extract(value, '$[6]')
         FROM json_each(?) WHERE true
         ON CONFLICT (id) DO UPDATE SET app = excluded.app, name = excluded.name, folder_id = excluded.folder_id,
           updated_at = excluded.updated_at, created_at = excluded.created_at, trashed_at = excluded.trashed_at`,
        JSON.stringify([['i1', 'livediagram', 'A', null, 1, 1, null]]),
      ],
      [
        `INSERT INTO drive_picture_state (id, read_at, full_at) VALUES (1, ?, ?)
         ON CONFLICT (id) DO UPDATE SET read_at = excluded.read_at, full_at = excluded.full_at`,
        1,
        1,
      ],
      ['INSERT INTO drive_picture_read (id, started_at) VALUES (1, ?)', 1],
      ...['items', 'folders', 'trash'].map((list): [string, ...unknown[]] => [
        `UPDATE drive_picture_read SET ${list}_cursor = ?, ${list}_done = ? WHERE id = 1`,
        null,
        1,
      ]),
      [
        `INSERT INTO drive_picture_next (list, id, row)
         SELECT ?, json_extract(value, '$.id'), value FROM json_each(?) WHERE true
         ON CONFLICT (list, id) DO UPDATE SET row = excluded.row`,
        'items',
        JSON.stringify([{ id: 'i1' }]),
      ],
      [
        `INSERT INTO drive_picture_rechecks (id, at) SELECT value, ? FROM json_each(?) WHERE true
         ON CONFLICT (id) DO UPDATE SET at = excluded.at`,
        1,
        JSON.stringify(['i1']),
      ],
      [
        `INSERT INTO drive_team (id, team_id, connected_by, connected_by_name, folder_name, paused_reason)
         VALUES (1, ?, ?, ?, ?, NULL)
         ON CONFLICT (id) DO UPDATE SET team_id = excluded.team_id, connected_by = excluded.connected_by,
           connected_by_name = excluded.connected_by_name, folder_name = excluded.folder_name, paused_reason = NULL`,
        'team_1',
        'a',
        'A',
        'F',
      ],
      ['UPDATE drive_team SET folder_name = ? WHERE id = 1', 'G'],
      ['UPDATE drive_team SET paused_reason = ? WHERE id = 1', 'plan'],
    ];
    for (const [statement, ...bindings] of statements)
      expect(() => sql.exec(statement, ...bindings), statement).not.toThrow();
  });
});
