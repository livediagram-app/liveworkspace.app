// A person's own space deleted, as they chose for what they made in it (liveworkspace/docs/specs/003-accounts/
// ending-a-space.md "Where the files go"): the pictures of its gallery and its saved shapes follow their files. One batch,
// and run again it finds only what is left. No picture's id or bytes change, so a file that places one shows it as before.

import { teamGalleryOwner } from '@liveworkspace/media';
import type { Env } from '../env';
import { LEFT_PREFIX } from '../picture-moves/held';
import { freeRows } from './convert';
import { galleryNamed } from './gallery';

/** `to`: the space they moved their files to. What was in the ended one's gallery and Library goes there, for only them to
 *  see: nobody chose to show it to the people in that one. Null: they deleted their files for good, so what only they saw
 *  is the space's like the rest, and goes as any deleted space's does, by the daily run, once no file places it. */
export async function endOwnSpace(
  env: Env,
  person: string,
  spaceId: string,
  to: string | null,
): Promise<void> {
  const db = env.MEDIA_DB;
  const from = teamGalleryOwner(spaceId);
  if (to === null) {
    await db.batch([
      db
        .prepare('UPDATE images SET private_to = NULL WHERE owner IN (?1, ?2) AND private_to = ?3')
        .bind(from, LEFT_PREFIX + from, person),
      db
        .prepare(
          `UPDATE library_items SET private_to = NULL
            WHERE scope = 'team' AND scope_id = ?1 AND private_to = ?2`,
        )
        .bind(spaceId, person),
    ]);
    return;
  }
  // The name the other space's gallery keeps its rows under now: somebody's My Work not converted yet has its own.
  const { into } = await galleryNamed(env, teamGalleryOwner(to));
  const names: [string, string][] = [
    [from, into],
    [LEFT_PREFIX + from, LEFT_PREFIX + into],
  ];
  await db.batch([
    ...names.map(([a, b]) =>
      db
        .prepare(`UPDATE images SET owner = ?2, private_to = ?3 WHERE ${freeRows('?1', '?2')}`)
        .bind(a, b, person),
    ),
    db
      .prepare(
        `UPDATE library_items SET scope_id = ?2, private_to = ?3 WHERE scope = 'team' AND scope_id = ?1`,
      )
      .bind(spaceId, to, person),
  ]);
}
