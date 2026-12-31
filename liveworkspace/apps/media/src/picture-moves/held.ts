// What a document holds where its content names something else (liveworkspace/docs/specs/006-media/media.md "Pictures
// follow their file"), and a gallery's let-go pictures. Read by every route that takes a document, so a moved file shows
// its own space's copy without a word of it being rewritten.

import type { MediaApp } from '@liveworkspace/media';
import type { Env } from '../env';

/** A picture its gallery has let go: in nobody's gallery, total or dedupe until its bytes go. */
export const LEFT_PREFIX = 'left:';
// The range every let-go owner falls in, so the owner index serves it (`;` follows `:`).
export const LEFT_OWNERS = `owner >= 'left:' AND owner < 'left;'`;

/** The gallery a row's owner names: a let-go picture is still its old gallery's to anyone who asks. */
export const galleryOf = (owner: string): string =>
  owner.startsWith(LEFT_PREFIX) ? owner.slice(LEFT_PREFIX.length) : owner;

/** SQL for the picture `document` of `app` holds where it names `image`: each is a bound parameter or a column. */
export const heldSql = (app: string, document: string, image: string): string =>
  `COALESCE((SELECT m.held_id FROM moved_refs m
     WHERE m.app = ${app} AND m.document = ${document} AND m.image_id = ${image}), ${image})`;

/** `POST /held`: of `images`, those `document` names and now holds as another picture, by the id it names. */
export async function heldImages(
  env: Env,
  app: MediaApp,
  document: string,
  images: readonly string[],
): Promise<Record<string, string>> {
  const { results } = await env.MEDIA_DB.prepare(
    `SELECT m.image_id AS id, m.held_id AS held FROM json_each(?3) j CROSS JOIN moved_refs m
      WHERE m.app = ?1 AND m.document = ?2 AND m.image_id = j.value AND m.held_id <> m.image_id`,
  )
    .bind(app, document, JSON.stringify(images))
    .all<{ id: string; held: string }>();
  return Object.fromEntries(results.map((r) => [r.id, r.held]));
}
