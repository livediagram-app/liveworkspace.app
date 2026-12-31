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
import { galleryOf, heldSql, LEFT_PREFIX } from './picture-moves/held';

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

// The owner's uploads, newest first: every one (the data export), or its pictures alone (an app's gallery, which
// never offers a PDF: media.md "PDFs").
export async function listImages(
  env: Env,
  owner: string,
  kinds: 'all' | 'pictures' = 'all',
): Promise<MediaImage[]> {
  const only = kinds === 'pictures' ? " AND content_type LIKE 'image/%'" : '';
  const { results } = await env.MEDIA_DB.prepare(
    `SELECT * FROM images WHERE owner = ?${only} ORDER BY created_at DESC, id`,
  )
    .bind(owner)
    .all<ImageRow>();
  return results.map(rowToImage);
}

/** One image, as `held` holds it when a document is named (media.md "Pictures follow their file"): the picture its space
 *  keeps in place of `id`. A let-go one is still its old gallery's. */
export async function getImage(
  env: Env,
  id: string,
  held: { app: MediaApp; document: string } | null = null,
): Promise<ImageRow | null> {
  const row = held
    ? await env.MEDIA_DB.prepare(`SELECT * FROM images WHERE id = ${heldSql('?2', '?3', '?1')}`)
        .bind(id, held.app, held.document)
        .first<ImageRow>()
    : await env.MEDIA_DB.prepare('SELECT * FROM images WHERE id = ?').bind(id).first<ImageRow>();
  return row && { ...row, owner: galleryOf(row.owner) };
}

/** The owner's picture with these bytes. One their gallery had let go comes back to it (media.md "Letting go"). */
export async function findBySha(
  env: Env,
  owner: string,
  sha256: string,
): Promise<MediaImage | null> {
  const row = await env.MEDIA_DB.prepare('SELECT * FROM images WHERE owner = ? AND sha256 = ?')
    .bind(owner, sha256)
    .first<ImageRow>();
  if (row) return rowToImage(row);
  const { results } = await env.MEDIA_DB.prepare(
    `UPDATE OR IGNORE images SET owner = ?1, left_at = NULL
      WHERE owner = '${LEFT_PREFIX}' || ?1 AND sha256 = ?2 RETURNING *`,
  )
    .bind(owner, sha256)
    .all<ImageRow>();
  return results[0] ? rowToImage(results[0]) : null;
}

export async function ownerTotals(
  env: Env,
  owner: string,
): Promise<{ count: number; bytes: number }> {
  const row = await env.MEDIA_DB.prepare(
    'SELECT COUNT(*) AS count, COALESCE(SUM(byte_size), 0) AS bytes FROM images WHERE owner = ?',
  )
    .bind(owner)
    .first<{ count: number; bytes: number }>();
  return { count: row?.count ?? 0, bytes: row?.bytes ?? 0 };
}

// Insert a stored image, checking both caps inside the statement so uploads racing each other can't
// together pass one. Null when nothing was inserted: the same bytes landed first from another upload, or
// a cap refused it.
export async function insertImage(
  env: Env,
  row: Omit<ImageRow, 'created_at'>,
  caps: Caps,
): Promise<MediaImage | null> {
  const createdAt = Date.now();
  const result = await env.MEDIA_DB.prepare(
    `INSERT OR IGNORE INTO images (id, owner, app, content_type, byte_size, width, height, sha256, original_name, created_at, document, source, arrived_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?12, ?13, ?14
     WHERE (?11 IS NULL OR (SELECT COALESCE(SUM(byte_size), 0) FROM images WHERE owner = ?2) + ?5 <= ?11)`,
  )
    .bind(
      row.id,
      row.owner,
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
    )
    .run();
  if (!result.meta.changes) return null;
  return rowToImage({ ...row, created_at: createdAt });
}

export async function deleteImageRow(env: Env, id: string): Promise<void> {
  await env.MEDIA_DB.prepare('DELETE FROM images WHERE id = ?').bind(id).run();
}

// Which documents place each of the owner's images, in any app, and which of them a Library item holds
// (libraries.md "Pictures": used, though no document places them). One read of the owner's references.
export async function usageOf(env: Env, owner: string): Promise<MediaUsageResponse> {
  const { results } = await env.MEDIA_DB.prepare(
    `SELECT r.image_id, r.app, r.document FROM refs r JOIN images i ON i.id = r.image_id
      WHERE i.owner = ? ORDER BY r.image_id, r.app, r.document`,
  )
    .bind(owner)
    .all<{ image_id: string; app: MediaApp | typeof LIBRARY_REF_APP; document: string }>();
  const usage: MediaUsage = {};
  const library = new Set<string>();
  for (const r of results) {
    if (r.app === LIBRARY_REF_APP) library.add(r.image_id);
    else (usage[r.image_id] ??= []).push({ app: r.app, document: r.document });
  }
  return { usage, library: [...library] };
}

// Which of the owner's images of `ids` nothing but `document` (in `app`) uses (media.md "Unused after a delete"): no
// other document's reference in any app, no Library item's, no unconfirmed reference but that document's own. One read,
// the release's rule without its claim, so an editor offers to delete only what nothing could miss.
// The asked ids drive it (CROSS JOIN keeps json_each outermost): each is one primary-key probe, so its cost is the
// 50 ids at most, never the owner's image count. Joined the other way SQLite walks the owner's index instead, every
// image they have: 52 ms at 100,000 against 0.05 ms this way.
export const UNUSED_SQL = `SELECT i.id FROM json_each(?4) j CROSS JOIN images i ON i.id = j.value
  WHERE i.owner = ?1
    AND NOT EXISTS (SELECT 1 FROM refs r WHERE r.image_id = i.id AND NOT (r.app = ?2 AND r.document = ?3))
    AND NOT EXISTS (SELECT 1 FROM pending_refs p WHERE p.image_id = i.id AND NOT (p.app = ?2 AND p.document = ?3))
  ORDER BY i.id`;

export async function unusedOf(
  env: Env,
  app: MediaApp,
  owner: string,
  document: string,
  ids: readonly string[],
): Promise<string[]> {
  const { results } = await env.MEDIA_DB.prepare(UNUSED_SQL)
    .bind(owner, app, document, JSON.stringify(ids))
    .all<{ id: string }>();
  return results.map((r) => r.id);
}

// A guest signed up: their images move to the account, in one statement, except those whose bytes the
// account already holds, which stay on the guest.
export async function mergeOwner(
  env: Env,
  from: string,
  to: string,
): Promise<{ moved: string[]; kept: string[] }> {
  const moved = await env.MEDIA_DB.prepare(
    `UPDATE images SET owner = ?2
      WHERE owner = ?1
        AND NOT EXISTS (SELECT 1 FROM images held WHERE held.owner = ?2 AND held.sha256 = images.sha256)
      RETURNING id`,
  )
    .bind(from, to)
    .all<{ id: string }>();
  const kept = await env.MEDIA_DB.prepare('SELECT id FROM images WHERE owner = ? ORDER BY id')
    .bind(from)
    .all<{ id: string }>();
  return { moved: moved.results.map((r) => r.id).sort(), kept: kept.results.map((r) => r.id) };
}

// Every image an owner uploaded, in every app: their ids, for R2, then the rows.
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
export async function deleteUnplacedRows(
  env: Env,
  owner: string,
  before: number,
): Promise<string[]> {
  const gone = await env.MEDIA_DB.prepare(
    `DELETE FROM images
      WHERE owner = ?1 AND created_at < ?2
        AND created_at >= COALESCE((SELECT started_at FROM team_gallery_backfill WHERE id = 1), 0)
        AND NOT EXISTS (SELECT 1 FROM refs WHERE refs.image_id = images.id)
        AND NOT EXISTS (SELECT 1 FROM pending_refs WHERE pending_refs.image_id = images.id)
      RETURNING id`,
  )
    .bind(owner, before)
    .all<{ id: string }>();
  return gone.results.map((r) => r.id);
}
