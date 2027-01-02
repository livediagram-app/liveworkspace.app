// Converting a person's gallery and library to their own space's (liveworkspace/docs/specs/003-accounts/
// blueprints/own-space.md "media"). Each is one batch, so a crash leaves either form whole, and each may be run again: a
// second run finds only what was written since. No picture's id, bytes or references change, and none is deleted.

import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { teamGalleryOwner } from '@liveworkspace/media';
import type { Env } from '../env';
import { LEFT_PREFIX } from '../picture-moves/held';
import { ownSpaceRow } from './gallery';

// The rows of `from` that can take the name `to`: a gallery holds the same bytes once under one name, so a picture whose
// bytes are already there keeps the name it has. Both forms are read as one gallery, so it is lost to nobody.
export const freeRows = (from: string, to: string) =>
  `owner = ${from} AND NOT EXISTS (SELECT 1 FROM images there WHERE there.owner = ${to} AND there.sha256 = images.sha256)`;

/** Everything kept as `person`'s alone becomes the gallery and Library of the space made for them, still for only them to
 *  see (`private_to`), and `ownSpaceId` is their own from now on. */
export async function convertOwnSpace(
  env: Env,
  person: string,
  ownSpaceId: string,
  now = Date.now(),
): Promise<void> {
  const db = env.MEDIA_DB;
  const space = myWorkId(person);
  const made = teamGalleryOwner(space);
  const names: [string, string][] = [
    [person, made],
    [LEFT_PREFIX + person, LEFT_PREFIX + made],
  ];
  await db.batch([
    ...names.flatMap(([from, to]) => [
      db
        .prepare(`UPDATE images SET owner = ?3, private_to = ?1 WHERE ${freeRows('?2', '?3')}`)
        .bind(person, from, to),
    ]),
    db
      .prepare(
        `UPDATE library_items SET scope = 'team', scope_id = ?2, private_to = ?1
          WHERE scope = 'personal' AND scope_id = ?1`,
      )
      .bind(person, space),
    db
      .prepare(
        `INSERT INTO own_spaces (person_id, space_id, converted_at) VALUES (?1, ?2, ?3)
         ON CONFLICT (person_id) DO UPDATE
           SET space_id = excluded.space_id, converted_at = COALESCE(converted_at, excluded.converted_at)`,
      )
      .bind(person, ownSpaceId, now),
  ]);
}

/** Someone's own space is another now. What they have under their bare id is the last one's gallery, so it is converted
 *  first when it has not been: left as it was, what others add there would still be theirs to open. */
export async function pointOwnSpace(
  env: Env,
  person: string,
  ownSpaceId: string,
  now = Date.now(),
): Promise<void> {
  const held = await ownSpaceRow(env, person);
  if (!held?.converted_at && ownSpaceId !== myWorkId(person)) {
    await convertOwnSpace(env, person, ownSpaceId, now);
    return;
  }
  await env.MEDIA_DB.prepare(
    `INSERT INTO own_spaces (person_id, space_id, converted_at) VALUES (?1, ?2, NULL)
     ON CONFLICT (person_id) DO UPDATE SET space_id = excluded.space_id`,
  )
    .bind(person, ownSpaceId)
    .run();
}

/** What only `person` saw of their own space's gallery and Library is everyone's in it from now on, whom accounts has seen
 *  to first (liveworkspace/docs/specs/003-accounts/own-space.md "The gallery"). Nothing while the two disagree on which space
 *  is theirs, or while it isn't converted. */
export async function openGallery(env: Env, person: string, space: string): Promise<void> {
  const db = env.MEDIA_DB;
  const made = teamGalleryOwner(space);
  const theirs = `private_to = ?1 AND EXISTS (SELECT 1 FROM own_spaces
    WHERE person_id = ?1 AND space_id = ?2 AND converted_at IS NOT NULL)`;
  await db.batch([
    db
      .prepare(`UPDATE images SET private_to = NULL WHERE owner IN (?3, ?4) AND ${theirs}`)
      .bind(person, space, made, LEFT_PREFIX + made),
    db
      .prepare(
        `UPDATE library_items SET private_to = NULL WHERE scope = 'team' AND scope_id = ?2 AND ${theirs}`,
      )
      .bind(person, space),
  ]);
}
