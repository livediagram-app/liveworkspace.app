// The Library's rows (liveworkspace/docs/specs/006-media/libraries.md): `library_items`, `library_legacy_copies`, and
// the `refs` each item's pictures are kept under (app `library`, document the item's id), so the unused-image sweep
// never takes a picture a library still holds.

import {
  LIBRARY_ITEMS_PER_SCOPE_MAX,
  LIBRARY_REF_APP,
  type LibraryItemSummary,
  type LibraryScope,
} from '@liveworkspace/media';
import { myWorkId, myWorkOwner } from '@liveworkspace/api-schema/my-work';
import type { Env } from '../env';
import type { Gallery } from '../own-space/gallery';
import { isOwnTo, scopeOfGallery, type Reader } from './reader';

export type LibraryRow = {
  id: string;
  scope: LibraryScope;
  scope_id: string;
  folder: string;
  title: string;
  width: number;
  height: number;
  kinds: string;
  elements: string;
  images: string;
  preview: string | null;
  app: string;
  created_by: string;
  legacy_ref: string | null;
  // The one account that sees it (migrations/0011_own_spaces.sql), or null for everyone in its space.
  private_to: string | null;
  created_at: number;
  updated_at: number;
};

type SummaryRow = Omit<LibraryRow, 'elements' | 'images' | 'created_by' | 'legacy_ref'>;

// An item keeps no picture of a file embedded in it (live-embeds.md "The snapshot picture"). One saved with such a
// picture was drawn with it too, so it shows its kinds and not that drawing.
const PREVIEW_COLUMN = `CASE WHEN instr(elements, '"livePoster"') > 0 THEN NULL ELSE preview END AS preview`;

/** Elements as an item keeps and gives them: an embedded file's link and name, never its picture. */
export function withoutFilePictures(elements: readonly unknown[]): unknown[] {
  return elements.map((el) => {
    if (typeof el !== 'object' || el === null || !('livePoster' in el)) return el;
    const { livePoster: _poster, ...rest } = el;
    return rest;
  });
}

const SUMMARY_COLUMNS = `id, scope, scope_id, folder, title, width, height, kinds, ${PREVIEW_COLUMN}, app, private_to, created_at, updated_at`;

function parseList(json: string): string[] {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

/** An item as its reader is shown it: what is in their own space is Personal to them, as it always was, and its space's
 *  to everyone else in it. */
export function rowToSummary(row: SummaryRow, reader: Reader): LibraryItemSummary {
  const team = row.scope === 'team' && !isOwnTo(reader, row);
  return {
    id: row.id,
    scope: team ? 'team' : 'personal',
    teamId: team ? row.scope_id : null,
    folder: row.folder,
    title: row.title,
    width: row.width,
    height: row.height,
    kinds: parseList(row.kinds),
    // A row read whole (one just saved, renamed) by the same rule as the list's column.
    preview:
      'elements' in row && String(row.elements).includes('"livePoster"') ? null : row.preview,
    app: row.app,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// The elements an item keeps; a row that won't parse reads as none.
export function rowElements(row: Pick<LibraryRow, 'id' | 'elements'>): unknown[] {
  try {
    const value: unknown = JSON.parse(row.elements);
    if (Array.isArray(value)) return withoutFilePictures(value);
  } catch {
    // Logged below.
  }
  console.warn('[library] corrupt elements', { id: row.id });
  return [];
}

export const rowImages = (row: Pick<LibraryRow, 'images'>): string[] => parseList(row.images);

// Every item its reader sees, newest first (reader.ts `sees`, as SQL): what is kept under their own name, each space's
// they are in, and what is theirs alone in the space made for them, whoever's own that is now.
export const LIST_SQL = `SELECT ${SUMMARY_COLUMNS} FROM library_items
  WHERE (scope = 'personal' AND scope_id = ?1)
     OR (scope = 'team' AND scope_id IN (SELECT value FROM json_each(?2))
       AND (private_to IS NULL OR private_to = ?1))
     OR (scope = 'team' AND scope_id = ?3 AND private_to = ?1)
  ORDER BY created_at DESC, id`;

export async function listRows(env: Env, reader: Reader): Promise<SummaryRow[]> {
  const { results } = await env.MEDIA_DB.prepare(LIST_SQL)
    .bind(reader.owner, JSON.stringify(reader.spaces), myWorkId(reader.owner))
    .all<SummaryRow>();
  return results;
}

export function getRow(env: Env, id: string): Promise<LibraryRow | null> {
  return env.MEDIA_DB.prepare('SELECT * FROM library_items WHERE id = ?')
    .bind(id)
    .first<LibraryRow>();
}

// An old shape library's item as this reader's copy of it, in either form.
export function getRowByLegacy(
  env: Env,
  reader: Reader,
  legacyRef: string,
): Promise<LibraryRow | null> {
  return env.MEDIA_DB.prepare(
    `SELECT * FROM library_items
      WHERE legacy_ref = ?1 AND ((scope = 'personal' AND scope_id = ?2)
         OR (scope = 'team' AND scope_id IN (SELECT value FROM json_each(?3)) AND private_to = ?2))`,
  )
    .bind(
      legacyRef,
      reader.owner,
      JSON.stringify([myWorkId(reader.owner), ...(reader.ownSpace ? [reader.ownSpace] : [])]),
    )
    .first<LibraryRow>();
}

export type NewRow = Omit<LibraryRow, 'created_at' | 'updated_at'>;

// The Library a row goes into, in both its forms: a space, and the account it was made for, if any.
function formsOfScope(row: Pick<LibraryRow, 'scope' | 'scope_id'>): [string, string | null] {
  return row.scope === 'team'
    ? [row.scope_id, myWorkOwner(row.scope_id)]
    : [myWorkId(row.scope_id), row.scope_id];
}
const HELD = (space: string, old: string) =>
  `(SELECT COUNT(*) FROM library_items WHERE scope = 'team' AND scope_id = ${space})
     + (SELECT COUNT(*) FROM library_items WHERE scope = 'personal' AND scope_id = ${old})`;

const refStatement = (env: Env, id: string, images: readonly string[]) =>
  env.MEDIA_DB.prepare(
    `INSERT OR IGNORE INTO refs (app, document, image_id) SELECT ?1, ?2, value FROM json_each(?3)`,
  ).bind(LIBRARY_REF_APP, id, JSON.stringify(images));

// Inserts rows into one scope, all or none, only while the scope then holds at most LIBRARY_ITEMS_PER_SCOPE_MAX: the
// cap is checked inside the statement, so saves racing each other can't together pass it. False when full. With
// `unlessCopied` (an old shape library, '<app>~<libraryId>') only while that library is not marked copied, so two first
// writes at once copy it once; false then too.
export async function insertRows(
  env: Env,
  rows: readonly NewRow[],
  extra: D1PreparedStatement[] = [],
  unlessCopied: string | null = null,
): Promise<boolean> {
  const first = rows[0];
  if (!first) return true;
  const now = Date.now();
  const db = env.MEDIA_DB;
  const forms = formsOfScope(first);
  const count = db.prepare(`SELECT ${HELD('?1', '?2')} AS n`).bind(...forms);
  const held = (await count.first<{ n: number }>())?.n ?? 0;
  if (held + rows.length > LIBRARY_ITEMS_PER_SCOPE_MAX) return false;
  const statements: D1PreparedStatement[] = [];
  rows.forEach((row, i) => {
    statements.push(
      db
        .prepare(
          `INSERT INTO library_items (id, scope, scope_id, folder, title, width, height, kinds, elements, images,
             preview, app, created_by, legacy_ref, created_at, updated_at, private_to)
           SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?15, ?18
           WHERE ${HELD('?19', '?20')} < ?16
             AND (?17 IS NULL OR NOT EXISTS
               (SELECT 1 FROM library_legacy_copies WHERE owner = ?13 AND legacy = ?17))`,
        )
        .bind(
          row.id,
          row.scope,
          row.scope_id,
          row.folder,
          row.title,
          row.width,
          row.height,
          row.kinds,
          row.elements,
          row.images,
          row.preview,
          row.app,
          row.created_by,
          row.legacy_ref,
          // Kept in the rows' order: the first is the newest.
          now - i,
          LIBRARY_ITEMS_PER_SCOPE_MAX,
          unlessCopied,
          row.private_to,
          ...forms,
        ),
      refStatement(env, row.id, rowImages(row)),
    );
  });
  const results = await db.batch([...statements, ...extra]);
  const inserted = results.filter((r, i) => i % 2 === 0 && i < rows.length * 2 && r.meta.changes);
  if (inserted.length === rows.length) return true;
  // A racing save filled the scope (or a racing copy came first) between the count and the batch: take back what landed.
  await deleteRows(
    env,
    rows.map((r) => r.id),
  );
  return false;
}

export async function renameRow(env: Env, id: string, title: string): Promise<LibraryRow | null> {
  return env.MEDIA_DB.prepare(
    'UPDATE library_items SET title = ?2, updated_at = ?3 WHERE id = ?1 RETURNING *',
  )
    .bind(id, title, Date.now())
    .first<LibraryRow>();
}

/** Which items a folder's rename takes: what everyone sees in the space `everyones` (null: none), and with `mine`, a
 *  person renaming in their own Library, what is theirs alone in `spaces` or kept under their own name. */
export type FolderOf = {
  everyones: string | null;
  mine: { person: string; spaces: string[] } | null;
};

export async function renameFolderRows(
  env: Env,
  of: FolderOf,
  from: string,
  to: string,
): Promise<number> {
  const result = await env.MEDIA_DB.prepare(
    `UPDATE library_items SET folder = ?2, updated_at = ?6
      WHERE folder = ?1 AND ((scope = 'team' AND scope_id = ?3 AND private_to IS NULL)
         OR (scope = 'personal' AND scope_id = ?4)
         OR (scope = 'team' AND scope_id IN (SELECT value FROM json_each(?5)) AND private_to = ?4))`,
  )
    .bind(
      from,
      to,
      of.everyones,
      of.mine?.person ?? null,
      JSON.stringify(of.mine?.spaces ?? []),
      Date.now(),
    )
    .run();
  return result.meta.changes ?? 0;
}

export async function deleteRows(env: Env, ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  const list = JSON.stringify(ids);
  await env.MEDIA_DB.batch([
    env.MEDIA_DB.prepare(
      'DELETE FROM library_items WHERE id IN (SELECT value FROM json_each(?1))',
    ).bind(list),
    env.MEDIA_DB.prepare(
      'DELETE FROM refs WHERE app = ?1 AND document IN (SELECT value FROM json_each(?2))',
    ).bind(LIBRARY_REF_APP, list),
  ]);
}

// The old shape libraries ('<app>~<libraryId>') already copied into this owner's Personal library.
export async function copiedLegacy(env: Env, owner: string): Promise<Set<string>> {
  const { results } = await env.MEDIA_DB.prepare(
    'SELECT legacy FROM library_legacy_copies WHERE owner = ?',
  )
    .bind(owner)
    .all<{ legacy: string }>();
  return new Set(results.map((r) => r.legacy));
}

// Marks a shape library copied, in the batch that copies it, only where its last row went in: insertRows takes a partial
// copy back, and a library marked with no copy would be listed nowhere.
export const markCopiedStatement = (env: Env, owner: string, legacy: string, lastRowId: string) =>
  env.MEDIA_DB.prepare(
    `INSERT OR IGNORE INTO library_legacy_copies (owner, legacy, copied_at)
     SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM library_items WHERE id = ?)`,
  ).bind(owner, legacy, Date.now(), lastRowId);

// A guest signed up: their Personal items, and the shape libraries they had copied, move to the account, whose own
// gallery `own` is. In its space they are the account's alone to see, as they were.
export async function mergeOwnerItems(
  env: Env,
  from: string,
  to: string,
  own: Gallery,
): Promise<number> {
  const into = scopeOfGallery(own);
  const [moved] = await env.MEDIA_DB.batch([
    env.MEDIA_DB.prepare(
      `UPDATE library_items SET scope = ?2, scope_id = ?3, private_to = ?4
        WHERE scope = 'personal' AND scope_id = ?1`,
    ).bind(from, into.scope, into.scopeId, into.scope === 'team' ? to : null),
    env.MEDIA_DB.prepare(
      `UPDATE OR IGNORE library_legacy_copies SET owner = ?2 WHERE owner = ?1`,
    ).bind(from, to),
    env.MEDIA_DB.prepare('DELETE FROM library_legacy_copies WHERE owner = ?').bind(from),
  ]);
  return moved?.meta.changes ?? 0;
}

// An account deleted: its Personal items go, with their picture references, and so does what only it could see in a
// space. Items it saved to a team stay.
export async function deleteOwnerItems(env: Env, owner: string): Promise<number> {
  const { results } = await env.MEDIA_DB.prepare(
    `SELECT id FROM library_items
      WHERE (scope = 'personal' AND scope_id = ?1)
         OR (scope = 'team' AND private_to = ?1 AND scope_id IN
           (SELECT ?2 UNION SELECT space_id FROM own_spaces WHERE person_id = ?1))`,
  )
    .bind(owner, myWorkId(owner))
    .all<{ id: string }>();
  const ids = results.map((r) => r.id);
  await deleteRows(env, ids);
  await env.MEDIA_DB.prepare('DELETE FROM library_legacy_copies WHERE owner = ?').bind(owner).run();
  return ids.length;
}
