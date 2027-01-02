// The images index (liveworkspace/docs/specs/006-media/media.md "Storage"): one row per stored image, its bytes in R2
// under the same id.

import {
  LIBRARY_REF_APP,
  type ImageSource,
  type MediaApp,
  type MediaImage,
  type MediaUsage,
  type MediaUsageResponse,
} from '@liveworkspace/media';
import type { Env } from './env';
import { FILES_HELD, UPLOAD_HOLD_MS } from './files/store';
import {
  answeredOwner,
  formsOf,
  NOBODY,
  seenBinds,
  seenSql,
  type Gallery,
} from './own-space/gallery';
import { heldSql, LEFT_PREFIX } from './picture-moves/held';

export type ImageRow = {
  id: string;
  owner: string;
  app: MediaApp;
  content_type: string;
  byte_size: number;
  width: number;
  height: number;
  sha256: string;
  original_name: string | null;
  created_at: number;
  // The document it was uploaded for (migrations/0002_image_document.sql), or null.
  document: string | null;
  // The tool that uploaded it (migrations/0003_image_source.sql), or null for a person's upload.
  source: ImageSource | null;
  // When it came to its gallery with a file, and when its gallery let it go (migrations/0010_picture_moves.sql); null for
  // an upload, and for one still in its gallery.
  arrived_at?: number | null;
  left_at?: number | null;
  // The one account that sees it when browsing (migrations/0011_own_spaces.sql), or null for everyone in its space.
  private_to?: string | null;
};

// The gallery's view of a row. The owner and the hash never leave the service through it.
export function rowToImage(row: ImageRow): MediaImage {
  return {
    id: row.id,
    contentType: row.content_type,
    byteSize: row.byte_size,
    width: row.width,
    height: row.height,
    originalName: row.original_name ?? undefined,
    createdAt: row.created_at,
    app: row.app,
    ...(row.source ? { source: row.source } : {}),
  };
}

// The bytes an owner may store; null is no cap. Images are never capped by how many (owner, 2026-12-06).
export type Caps = { maxBytes: number | null };

// The owner's uploads its asker sees, newest first: every one (the data export), or its pictures alone (an app's
// gallery, which never offers a PDF: media.md "PDFs"), each one only the asker sees marked.
export const LIST_SQL = `SELECT * FROM images WHERE ${seenSql('?1', '?2', '?3')}`;

export async function listImages(
  env: Env,
  gallery: Gallery,
  kinds: 'all' | 'pictures' = 'all',
): Promise<MediaImage[]> {
  const pictures = kinds === 'pictures';
  const only = pictures ? " AND content_type LIKE 'image/%'" : '';
  const { results } = await env.MEDIA_DB.prepare(`${LIST_SQL}${only} ORDER BY created_at DESC, id`)
    .bind(...seenBinds(gallery))
    .all<ImageRow>();
  return results.map((row) => ({
    ...rowToImage(row),
    ...(pictures && row.private_to ? { private: true as const } : {}),
  }));
}

/** One image's row as it is stored, as `document` holds it when one is named (media.md "Pictures follow their file"): the
 *  picture its space keeps in place of `id`. */
export function imageRow(
  env: Env,
  id: string,
  document: string | null = null,
): Promise<ImageRow | null> {
  return document
    ? env.MEDIA_DB.prepare(`SELECT * FROM images WHERE id = ${heldSql('?2', '?1')}`)
        .bind(id, document)
        .first<ImageRow>()
    : env.MEDIA_DB.prepare('SELECT * FROM images WHERE id = ?').bind(id).first<ImageRow>();
}

/** The same, with its owner as the service answers it (own-space/gallery.ts `answeredOwner`): a let-go one is still its
 *  old gallery's, and one a single person sees when browsing is that person's. */
export async function getImage(
  env: Env,
  id: string,
  document: string | null = null,
): Promise<ImageRow | null> {
  const row = await imageRow(env, id, document);
  return row && { ...row, owner: answeredOwner(row) };
}

// What the asker sees of a gallery, over the rows it had let go: the same rule, by their old gallery.
const SEEN_LEFT = `(images.private_to = ?4 OR images.owner = '${LEFT_PREFIX}' || ?4
  OR (images.private_to IS NULL AND images.owner = '${LEFT_PREFIX}' || ?1))`;
const SEEN_LIVE = `(images.private_to = ?4 OR images.owner = ?4
  OR (images.private_to IS NULL AND images.owner = ?1))`;

export const BY_SHA_SQL = `SELECT * FROM images WHERE owner IN (?1, ?2) AND sha256 = ?3`;

/** The gallery's picture with these bytes: `seen`, only one its asker sees, so a hash says nothing of the rest; `any`,
 *  whichever it has, one the asker sees first. One the gallery had let go comes back to it (media.md "Letting go"). */
export async function findBySha(
  env: Env,
  gallery: Gallery,
  sha256: string,
  which: 'seen' | 'any',
): Promise<ImageRow | null> {
  const [space, old] = formsOf(gallery);
  const binds = [space, old, sha256, gallery.viewer] as const;
  const row = await env.MEDIA_DB.prepare(
    `${BY_SHA_SQL}${which === 'seen' ? ` AND ${SEEN_LIVE}` : ''} ORDER BY COALESCE(${SEEN_LIVE}, 0) DESC, id LIMIT 1`,
  )
    .bind(...binds)
    .first<ImageRow>();
  if (row) return row;
  const { results } = await env.MEDIA_DB.prepare(
    `UPDATE OR IGNORE images SET owner = substr(owner, ${LEFT_PREFIX.length + 1}), left_at = NULL
      WHERE id = (SELECT id FROM images
         WHERE owner IN ('${LEFT_PREFIX}' || ?1, '${LEFT_PREFIX}' || ?2) AND sha256 = ?3
           ${which === 'seen' ? `AND ${SEEN_LEFT}` : ''}
         ORDER BY COALESCE(${SEEN_LEFT}, 0) DESC, id LIMIT 1)
      RETURNING *`,
  )
    .bind(...binds)
    .all<ImageRow>();
  return results[0] ?? null;
}

/** Someone else in the space uploaded the bytes of a picture only one person saw there: a gallery holds the same bytes
 *  once, so it is the space's from now on, under the name it was uploaded with this time. */
export async function shareImage(
  env: Env,
  id: string,
  gallery: Gallery,
  originalName: string | null,
): Promise<void> {
  await env.MEDIA_DB.prepare(
    `UPDATE OR IGNORE images SET owner = ?2, private_to = NULL, original_name = ?3 WHERE id = ?1`,
  )
    .bind(id, gallery.space, originalName)
    .run();
}

/** What a gallery stores, whoever sees it: `bytes` with its space's files, which share its File Storage (files/store.ts). */
export async function ownerTotals(
  env: Env,
  gallery: Gallery,
): Promise<{ count: number; bytes: number }> {
  const row = await env.MEDIA_DB.prepare(
    `SELECT COUNT(*) AS count, COALESCE(SUM(byte_size), 0) + ${FILES_HELD('?1', '?2', '?3')} AS bytes
       FROM images WHERE owner IN (?1, ?2)`,
  )
    .bind(...formsOf(gallery), Date.now() - UPLOAD_HOLD_MS)
    .first<{ count: number; bytes: number }>();
  return { count: row?.count ?? 0, bytes: row?.bytes ?? 0 };
}

// Insert a stored image into `gallery`, checking both caps inside the statement so uploads racing each other can't
// together pass one. Null when nothing was inserted: the same bytes landed first from another upload, or
// a cap refused it.
export async function insertImage(
  env: Env,
  row: Omit<ImageRow, 'created_at' | 'owner' | 'private_to' | 'left_at'>,
  gallery: Gallery,
  caps: Caps,
): Promise<MediaImage | null> {
  const createdAt = Date.now();
  const result = await env.MEDIA_DB.prepare(
    `INSERT OR IGNORE INTO images (id, owner, app, content_type, byte_size, width, height, sha256, original_name, created_at, document, source, arrived_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?12, ?13, ?14
     WHERE (?11 IS NULL OR (SELECT COALESCE(SUM(byte_size), 0) FROM images WHERE owner IN (?15, ?16))
              + ${FILES_HELD('?15', '?16', '?17')} + ?5 <= ?11)
       AND NOT EXISTS (SELECT 1 FROM images held WHERE held.owner IN (?15, ?16) AND held.sha256 = ?8)`,
  )
    .bind(
      row.id,
      gallery.into,
      row.app,
      row.content_type,
      row.byte_size,
      row.width,
      row.height,
      row.sha256,
      row.original_name,
      createdAt,
      caps.maxBytes,
      row.document,
      row.source,
      row.arrived_at ?? null,
      ...formsOf(gallery),
      createdAt - UPLOAD_HOLD_MS,
    )
    .run();
  if (!result.meta.changes) return null;
  return rowToImage({ ...row, owner: gallery.into, created_at: createdAt });
}

export async function deleteImageRow(env: Env, id: string): Promise<void> {
  await env.MEDIA_DB.prepare('DELETE FROM images WHERE id = ?').bind(id).run();
}

// Which documents place each of the owner's images its asker sees, in any app, and which of them a Library item holds
// (libraries.md "Pictures": used, though no document places them). One read of the owner's references.
export async function usageOf(env: Env, gallery: Gallery): Promise<MediaUsageResponse> {
  const { results } = await env.MEDIA_DB.prepare(
    `SELECT r.image_id, r.app, r.document FROM refs r JOIN images i ON i.id = r.image_id
      WHERE ${seenSql('?1', '?2', '?3', 'i')} ORDER BY r.image_id, r.app, r.document`,
  )
    .bind(...seenBinds(gallery))
    .all<{ image_id: string; app: MediaApp | typeof LIBRARY_REF_APP; document: string }>();
  const usage: MediaUsage = {};
  const library = new Set<string>();
  for (const r of results) {
    if (r.app === LIBRARY_REF_APP) library.add(r.image_id);
    else (usage[r.image_id] ??= []).push({ app: r.app, document: r.document });
  }
  // A person's own gallery that is their space's by now: other people's items place its pictures too.
  const space = gallery.own && gallery.converted;
  return { usage, library: [...library], ...(space ? { space } : {}) };
}

// Which of the owner's images of `ids` nothing but `document` (in `app`) uses (media.md "Unused after a delete"): no
// other document's reference in any app, no Library item's, no unconfirmed reference but that document's own. One read,
// the release's rule without its claim, so an editor offers to delete only what nothing could miss.
// The asked ids drive it (CROSS JOIN keeps json_each outermost): each is one primary-key probe, so its cost is the
// 50 ids at most, never the owner's image count. Joined the other way SQLite walks the owner's index instead, every
// image they have: 52 ms at 100,000 against 0.05 ms this way.
export const UNUSED_SQL = `SELECT i.id FROM json_each(?4) j CROSS JOIN images i ON i.id = j.value
  WHERE ${seenSql('?1', '?5', '?6', 'i')}
    AND NOT EXISTS (SELECT 1 FROM refs r WHERE r.image_id = i.id AND NOT (r.app = ?2 AND r.document = ?3))
    AND NOT EXISTS (SELECT 1 FROM pending_refs p WHERE p.image_id = i.id AND NOT (p.app = ?2 AND p.document = ?3))
  ORDER BY i.id`;

export async function unusedOf(
  env: Env,
  app: MediaApp,
  gallery: Gallery,
  document: string,
  ids: readonly string[],
): Promise<string[]> {
  const [owners, space, viewer] = seenBinds(gallery);
  const { results } = await env.MEDIA_DB.prepare(UNUSED_SQL)
    .bind(owners, app, document, JSON.stringify(ids), space, viewer)
    .all<{ id: string }>();
  return results.map((r) => r.id);
}

// A guest signed up: their images move to the account's own gallery `to`, in one statement, except those whose bytes it
// already holds, which stay on the guest. In a space's gallery they are the account's alone to see, as they were.
export async function mergeOwner(
  env: Env,
  from: string,
  to: Gallery,
): Promise<{ moved: string[]; kept: string[] }> {
  const moved = await env.MEDIA_DB.prepare(
    `UPDATE images SET owner = ?2, private_to = ?5
      WHERE owner = ?1
        AND NOT EXISTS (SELECT 1 FROM images held WHERE held.owner IN (?3, ?4) AND held.sha256 = images.sha256)
      RETURNING id`,
  )
    .bind(from, to.into, ...formsOf(to), to.converted ? to.viewer : null)
    .all<{ id: string }>();
  const kept = await env.MEDIA_DB.prepare('SELECT id FROM images WHERE owner = ? ORDER BY id')
    .bind(from)
    .all<{ id: string }>();
  return { moved: moved.results.map((r) => r.id).sort(), kept: kept.results.map((r) => r.id) };
}

// Every image kept under an owner's own name, in every app: their ids, for R2, then the rows.
export async function deleteOwnerRows(env: Env, owner: string): Promise<string[]> {
  const gone = await env.MEDIA_DB.prepare(
    `DELETE FROM images WHERE owner IN (?1, '${LEFT_PREFIX}' || ?1) RETURNING id`,
  )
    .bind(owner)
    .all<{ id: string }>();
  return gone.results.map((r) => r.id);
}

// The pictures of a gallery whose team is gone (library/deleted-teams.ts) that nothing places, their rows deleted:
// answers whose bytes go. In one statement, so a reference that lands meanwhile keeps its picture. Kept: one any
// reference names, unconfirmed ones included; one newer than `before`, whose item may not have reported it yet; and one
// from before team galleries began (picture-moves/run.ts), which a liveplanner plan that has not reported could still hold.
// Nor one only one person sees: they may still have an account, and it is theirs. The daily sweep takes it once unused.
// One its person deleted for good (`NOBODY`) goes with the rest.
export async function deleteUnplacedRows(
  env: Env,
  owner: string,
  before: number,
): Promise<string[]> {
  const gone = await env.MEDIA_DB.prepare(
    `DELETE FROM images
      WHERE owner = ?1 AND (private_to IS NULL OR private_to = '${NOBODY}') AND created_at < ?2
        AND created_at >= COALESCE((SELECT started_at FROM team_gallery_backfill WHERE id = 1), 0)
        AND NOT EXISTS (SELECT 1 FROM refs WHERE refs.image_id = images.id)
        AND NOT EXISTS (SELECT 1 FROM pending_refs WHERE pending_refs.image_id = images.id)
      RETURNING id`,
  )
    .bind(owner, before)
    .all<{ id: string }>();
  return gone.results.map((r) => r.id);
}
