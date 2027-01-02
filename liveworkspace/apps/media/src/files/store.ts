// The files' rows and bytes (liveworkspace/docs/specs/006-media/files.md "Storage"). A row is there before its bytes and
// goes before them, and what is to go is written down with it, so neither is ever left without the other.

import {
  readFileMeta,
  type FileGroup,
  type FileMeta,
  type FileSummary,
} from '@liveworkspace/files';
import type { Env } from '../env';
import { formsOf, type Gallery } from '../own-space/gallery';

export type FileRow = {
  id: string;
  storage_key: string;
  owner: string;
  uploader: string;
  state: 'uploading' | 'stored' | 'kept';
  byte_size: number;
  content_type: string;
  file_group: FileGroup;
  name: string;
  folder_id: string | null;
  meta: string;
  thumb_at: number | null;
  thumb_type: string | null;
  created_at: number;
};

/** Every file's key starts so; no other object in the bucket does. */
export const FILE_KEY_PREFIX = 'files/';
/** A new place for a file's bytes: two random ids, 244 bits nobody can guess. */
export const newStorageKey = (): string =>
  `${FILE_KEY_PREFIX}${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll('-', '');
export const thumbKey = (storageKey: string): string => `${storageKey}.thumb`;

/** An upload holds its room in File Storage for this long: past it, it was left. */
export const UPLOAD_HOLD_MS = 60 * 60 * 1000;

export const fileRow = (env: Env, id: string): Promise<FileRow | null> =>
  env.MEDIA_DB.prepare('SELECT * FROM files WHERE id = ?').bind(id).first<FileRow>();

/** What was measured of a file, as its row keeps it. */
export const readMeta = (row: Pick<FileRow, 'meta'>): FileMeta => {
  try {
    return readFileMeta(JSON.parse(row.meta));
  } catch {
    return {};
  }
};

export const summaryOf = (row: FileRow): FileSummary => ({
  size: row.byte_size,
  group: row.file_group,
  ...readMeta(row),
  ...(row.thumb_at === null ? {} : { thumb: row.thumb_at }),
});

/** What files take of a gallery's File Storage, as SQL over its two owners and the moment uploads are held from. */
export const FILES_HELD = (a: string, b: string, since: string): string =>
  `(SELECT COALESCE(SUM(byte_size), 0) FROM files
     WHERE owner IN (${a}, ${b}) AND (state <> 'uploading' OR created_at > ${since}))`;

export type Reservation = Pick<FileRow, 'id' | 'uploader' | 'byte_size' | 'name' | 'folder_id'> & {
  meta: FileMeta;
};

/** Holds room for a file before a byte of it is read: the pictures and files of its space, everything on its way, and this
 *  one, all within `maxBytes` (null: no cap), asked inside the write so uploads at one moment can't pass it together.
 *  Tried again by the same person, it takes over from the last try. Answers its key, or null for no room. */
export async function reserve(
  env: Env,
  file: Reservation,
  gallery: Gallery,
  maxBytes: number | null,
  now = Date.now(),
): Promise<string | null> {
  const db = env.MEDIA_DB;
  const key = newStorageKey();
  const [space, old] = formsOf(gallery);
  const results = await db.batch([
    // The last try's bytes may still be landing: theirs is the sweep's to clear, once they can't be.
    db
      .prepare(
        `INSERT OR IGNORE INTO file_drops (storage_key, at)
         SELECT storage_key, ?2 FROM files WHERE id = ?1 AND state = 'uploading' AND uploader = ?3`,
      )
      .bind(file.id, now, file.uploader),
    db
      .prepare("DELETE FROM files WHERE id = ?1 AND state = 'uploading' AND uploader = ?2")
      .bind(file.id, file.uploader),
    db
      .prepare(
        `INSERT OR IGNORE INTO files
           (id, storage_key, owner, uploader, state, byte_size, name, folder_id, meta, created_at)
         SELECT ?1, ?2, ?3, ?4, 'uploading', ?5, ?6, ?7, ?8, ?9
          WHERE ?10 IS NULL
             OR (SELECT COALESCE(SUM(byte_size), 0) FROM images WHERE owner IN (?11, ?12))
                + ${FILES_HELD('?11', '?12', '?13')} + ?5 <= ?10`,
      )
      .bind(
        file.id,
        key,
        space,
        file.uploader,
        file.byte_size,
        file.name,
        file.folder_id,
        JSON.stringify(file.meta),
        now,
        maxBytes,
        space,
        old,
        now - UPLOAD_HOLD_MS,
      ),
  ]);
  return results[2]!.meta.changes > 0 ? key : null;
}

/** Every byte is here. One so slow that it no longer held its room is asked for it again: others may have taken it. */
export async function markStored(
  env: Env,
  id: string,
  key: string,
  file: { contentType: string; group: FileGroup; size: number },
  gallery: Gallery,
  maxBytes: number | null,
  now = Date.now(),
): Promise<'stored' | 'full' | 'replaced'> {
  const written = await env.MEDIA_DB.prepare(
    `UPDATE files SET state = 'stored', content_type = ?3, file_group = ?4, byte_size = ?5
      WHERE id = ?1 AND storage_key = ?2 AND state = 'uploading'
        AND (?6 IS NULL OR created_at > ?9
          OR (SELECT COALESCE(SUM(byte_size), 0) FROM images WHERE owner IN (?7, ?8))
             + ${FILES_HELD('?7', '?8', '?9')} + ?5 <= ?6)`,
  )
    .bind(
      id,
      key,
      file.contentType,
      file.group,
      file.size,
      maxBytes,
      ...formsOf(gallery),
      now - UPLOAD_HOLD_MS,
    )
    .run();
  if (written.meta.changes > 0) return 'stored';
  const row = await fileRow(env, id);
  return row?.storage_key === key && row.state === 'uploading' ? 'full' : 'replaced';
}

/** Takes a stored file up again to ask for its item: a day from now before the daily run may clear it, so the two never
 *  meet. False when it has just been cleared. */
export async function claimStored(env: Env, id: string, now = Date.now()): Promise<boolean> {
  const written = await env.MEDIA_DB.prepare(
    "UPDATE files SET created_at = MAX(created_at, ?2) WHERE id = ?1 AND state IN ('stored', 'kept')",
  )
    .bind(id, now)
    .run();
  return written.meta.changes > 0;
}

/** Its item is made: it is the item's from here on. */
export const markKept = (env: Env, id: string) =>
  env.MEDIA_DB.prepare("UPDATE files SET state = 'kept' WHERE id = ? AND state = 'stored'")
    .bind(id)
    .run();

/** What a gallery's files take of its File Storage. */
export async function fileBytesOf(env: Env, gallery: Gallery, now = Date.now()): Promise<number> {
  const row = await env.MEDIA_DB.prepare(`SELECT ${FILES_HELD('?1', '?2', '?3')} AS bytes`)
    .bind(...formsOf(gallery), now - UPLOAD_HOLD_MS)
    .first<{ bytes: number }>();
  return row?.bytes ?? 0;
}

// R2 takes this many keys a delete; a file is two.
const DROP_PAGE = 500;

// The bytes of keys already written down in `file_drops`, then the keys. What fails waits for the next run.
async function deleteBytes(env: Env, keys: readonly string[]): Promise<void> {
  for (let i = 0; i < keys.length; i += DROP_PAGE) {
    const page = keys.slice(i, i + DROP_PAGE);
    if (!env.MEDIA) return;
    try {
      await env.MEDIA.delete(page.flatMap((key) => [key, thumbKey(key)]));
    } catch (error) {
      console.error(
        '[files] R2 delete failed, kept for the next run',
        { keys: page.length },
        error,
      );
      continue;
    }
    await env.MEDIA_DB.prepare(
      'DELETE FROM file_drops WHERE storage_key IN (SELECT value FROM json_each(?))',
    )
      .bind(JSON.stringify(page))
      .run();
  }
}

/** Deletes files for good, rows first. `only`: a condition they must still meet as they go, and `before`: older than this
 *  still, as they go. Answers how many went. */
export async function dropFiles(
  env: Env,
  ids: readonly string[],
  only = 'true',
  now = Date.now(),
  before = Number.MAX_SAFE_INTEGER,
): Promise<number> {
  if (ids.length === 0) return 0;
  const db = env.MEDIA_DB;
  const list = JSON.stringify(ids);
  const which = `id IN (SELECT value FROM json_each(?1)) AND created_at < ?3 AND ${only}`;
  const [, gone] = await db.batch<{ storage_key: string }>([
    db
      .prepare(
        `INSERT OR IGNORE INTO file_drops (storage_key, at) SELECT storage_key, ?2 FROM files WHERE ${which}`,
      )
      .bind(list, now, before),
    db.prepare(`DELETE FROM files WHERE ${which} RETURNING storage_key`).bind(list, now, before),
  ]);
  const keys = gone!.results.map((r) => r.storage_key);
  await deleteBytes(env, keys);
  return keys.length;
}

/** One try's row and bytes, where it is still the one (a dropped connection, a file that isn't what it said). */
export async function dropTry(env: Env, id: string, key: string): Promise<void> {
  const db = env.MEDIA_DB;
  await db.batch([
    db
      .prepare('INSERT OR IGNORE INTO file_drops (storage_key, at) VALUES (?, ?)')
      .bind(key, Date.now()),
    db
      .prepare("DELETE FROM files WHERE id = ? AND storage_key = ? AND state = 'uploading'")
      .bind(id, key),
  ]);
  await deleteBytes(env, [key]);
}

/** The bytes still to go: a delete that failed, and tries another took over from, once none can still be landing. */
export async function clearDrops(env: Env, now = Date.now()): Promise<number> {
  const { results } = await env.MEDIA_DB.prepare(
    'SELECT storage_key FROM file_drops WHERE at < ? ORDER BY at LIMIT 5000',
  )
    .bind(now - UPLOAD_HOLD_MS)
    .all<{ storage_key: string }>();
  await deleteBytes(
    env,
    results.map((r) => r.storage_key),
  );
  return results.length;
}

/** A thumbnail stored, or what was measured of the file noted, or both. */
export async function noteFile(
  env: Env,
  row: FileRow,
  note: { meta: FileMeta; thumb?: { at: number; type: string } },
): Promise<FileRow> {
  const meta = JSON.stringify({ ...readMeta(row), ...note.meta });
  const next = {
    ...row,
    meta,
    ...(note.thumb ? { thumb_at: note.thumb.at, thumb_type: note.thumb.type } : {}),
  };
  await env.MEDIA_DB.prepare('UPDATE files SET meta = ?, thumb_at = ?, thumb_type = ? WHERE id = ?')
    .bind(next.meta, next.thumb_at, next.thumb_type, row.id)
    .run();
  return next;
}
