// The writes that put a picture where its files are (liveworkspace/docs/specs/006-media/media.md "Pictures follow their
// file"). In this order, so a run cut short never leaves a file naming a picture that is gone: the copy is stored, the
// files are pointed at it, then the old one is let go. Each write repeats its own conditions, so a reference, an upload
// or a delete that lands meanwhile is respected, and running any of it again changes nothing.

import type { Env } from '../env';
import { copyPicture } from '../copy-picture';
import { findBySha, type ImageRow } from '../images';
import { formsOf, formsOfOwner, type Gallery } from '../own-space/gallery';
import type { Doc } from './ask';
import { LEFT_OWNERS, LEFT_PREFIX } from './held';

/** One picture, the gallery its files are in now, and those files. `goes`: nothing outside them uses it and it may leave
 *  its gallery, so it moves rather than being copied. */
export type Placing = { image: ImageRow; to: Gallery; docs: readonly Doc[]; goes: boolean };

const docsJson = (docs: readonly Doc[]) => JSON.stringify(docs.map((d) => [d.app, d.document]));
// Whether the row `r` (its app and document) is one of the files in the JSON list `list`.
const oneOf = (r: string, list: string) =>
  `EXISTS (SELECT 1 FROM json_each(${list}) d
     WHERE json_extract(d.value, '$[0]') = ${r}.app AND json_extract(d.value, '$[1]') = ${r}.document)`;
// The same for `moved_refs`, read through its key.
const inDocs = (list: string) =>
  `document IN (SELECT json_extract(value, '$[1]') FROM json_each(${list}))`;
const UNUSED = `NOT EXISTS (SELECT 1 FROM refs r WHERE r.image_id = images.id)
  AND NOT EXISTS (SELECT 1 FROM pending_refs p WHERE p.image_id = images.id)`;

/** Moves those of `placings` that may go as they are, in one batch. Answers the ones left to place one by one: the
 *  gallery already has the bytes, or something else came to use the picture since it was read. One that came from a
 *  personal gallery is its new gallery's like any other: everyone there sees it. Its old gallery is matched by either
 *  name, so one converted meanwhile still goes. */
export async function moveWhole(
  env: Env,
  placings: readonly Placing[],
  now: number,
): Promise<{ moved: number; rest: Placing[] }> {
  if (placings.length === 0) return { moved: 0, rest: [] };
  const db = env.MEDIA_DB;
  const results = await db.batch(
    placings.map(({ image, to, docs }) =>
      db
        .prepare(
          `UPDATE images SET owner = ?1, arrived_at = ?2, private_to = NULL
            WHERE id = ?3 AND owner IN (?4, ?6)
              AND NOT EXISTS (SELECT 1 FROM images held
                 WHERE held.owner IN (?7, ?8, '${LEFT_PREFIX}' || ?7, '${LEFT_PREFIX}' || ?8)
                   AND held.sha256 = images.sha256)
              AND NOT EXISTS (SELECT 1 FROM refs r WHERE r.image_id = images.id AND NOT ${oneOf('r', '?5')})
              AND NOT EXISTS (SELECT 1 FROM pending_refs p WHERE p.image_id = images.id)`,
        )
        .bind(
          to.into,
          now,
          image.id,
          formsOfOwner(image.owner)[0],
          docsJson(docs),
          formsOfOwner(image.owner)[1],
          ...formsOf(to),
        ),
    ),
  );
  const rest = placings.filter((_, i) => !results[i]!.meta?.changes);
  return { moved: placings.length - rest.length, rest };
}

/** Gives `docs` the picture `held` wherever they hold `image`, in one transaction. A file that stopped holding it
 *  meanwhile gets no reference. */
async function point(env: Env, image: string, held: string, docs: readonly Doc[]): Promise<void> {
  const db = env.MEDIA_DB;
  const list = docsJson(docs);
  await db.batch([
    db
      .prepare(`UPDATE moved_refs SET held_id = ?1 WHERE held_id = ?2 AND ${inDocs('?3')}`)
      .bind(held, image, list),
    db
      .prepare(
        `INSERT INTO moved_refs (document, image_id, held_id)
         SELECT json_extract(value, '$[1]'), ?2, ?1 FROM json_each(?3) WHERE true
         ON CONFLICT (document, image_id) DO UPDATE SET held_id = excluded.held_id`,
      )
      .bind(held, image, list),
    db
      .prepare(`DELETE FROM moved_refs WHERE image_id = ?1 AND held_id = ?1 AND ${inDocs('?2')}`)
      .bind(held, list),
    db
      .prepare(
        `INSERT OR IGNORE INTO refs (app, document, image_id)
         SELECT r.app, r.document, ?1 FROM refs r WHERE r.image_id = ?2 AND ${oneOf('r', '?3')}`,
      )
      .bind(held, image, list),
    db.prepare(`DELETE FROM refs WHERE image_id = ?1 AND ${oneOf('refs', '?2')}`).bind(image, list),
  ]);
}

/** Lets a picture nothing uses any more leave its gallery; its bytes stay until `dropLeft`. */
async function letGo(env: Env, image: ImageRow, now: number): Promise<void> {
  await env.MEDIA_DB.prepare(
    `UPDATE OR IGNORE images SET owner = '${LEFT_PREFIX}' || owner, left_at = ?1
      WHERE id = ?2 AND owner IN (?3, ?4) AND ${UNUSED}`,
  )
    .bind(now, image.id, ...formsOfOwner(image.owner))
    .run();
}

/** Places one picture `moveWhole` left: its files are given the new gallery's own copy, made when it has none. Past the
 *  gallery's Image Storage if need be: the caps limit uploads, and a move never loses a picture. `copied` when bytes were
 *  stored, null when the picture's bytes are missing (nothing changes). */
export async function placeOne(
  env: Env,
  bucket: R2Bucket,
  { image, to, docs, goes }: Placing,
  now: number,
): Promise<{ copied: boolean } | null> {
  const there = await findBySha(env, to, image.sha256, 'any');
  const held =
    there?.id ?? (await copyPicture(env, bucket, image.app, image, to, { maxBytes: null }, now));
  // `full` cannot be: no cap was given. It would mean the same bytes came and went at that moment.
  if (held === null || held === 'full') return null;
  await point(env, image.id, held, docs);
  if (goes) await letGo(env, image, now);
  return { copied: !there };
}

// Rows a statement takes, and R2's most keys a delete.
const DROP_PAGE = 500;
// A picture let go is kept this long, as an unplaced upload is (config.ts UNUSED_IMAGE_AGE_MS).
export const LEFT_KEEP_MS = 30 * 24 * 60 * 60 * 1000;

/** The daily run's last step: a let-go picture something places after all goes back to its gallery (unless that has the
 *  same bytes by now: it is then served as it is), and one let go long ago goes for good, row then bytes. */
export async function dropLeft(env: Env, now: number): Promise<{ back: number; dropped: number }> {
  const db = env.MEDIA_DB;
  const back = await db
    .prepare(
      `UPDATE OR IGNORE images SET owner = substr(owner, ${LEFT_PREFIX.length + 1}), left_at = NULL
        WHERE ${LEFT_OWNERS} AND NOT (${UNUSED})`,
    )
    .run();
  let dropped = 0;
  for (;;) {
    const gone = await db
      .prepare(
        `DELETE FROM images WHERE id IN (
           SELECT id FROM images WHERE ${LEFT_OWNERS} AND left_at < ?1 AND ${UNUSED} LIMIT ${DROP_PAGE})
         RETURNING id`,
      )
      .bind(now - LEFT_KEEP_MS)
      .all<{ id: string }>();
    const ids = gone.results.map((r) => r.id);
    if (ids.length > 0) {
      dropped += ids.length;
      await env.MEDIA?.delete(ids).catch((err: unknown) =>
        console.error('[media] R2 delete failed for pictures let go', err),
      );
    }
    if (ids.length < DROP_PAGE) return { back: back.meta?.changes ?? 0, dropped };
  }
}
