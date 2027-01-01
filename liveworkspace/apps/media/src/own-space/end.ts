// A person's own space deleted, as they chose for what they made in it (liveworkspace/docs/specs/003-accounts/
// ending-a-space.md "Where the files go"): the pictures of its gallery and its saved shapes follow their files. One batch,
// and run again it finds only what is left. No picture's id or bytes change, so a file that places one shows it as before.

import { isBareOwner, teamGalleryOwner } from '@liveworkspace/media';
import type { Env } from '../env';
import { scopeOfGallery } from '../library/reader';
import { LEFT_PREFIX } from '../picture-moves/held';
import { freeRows } from './convert';
import { galleryNamed, NOBODY } from './gallery';

/** `to`: the space they moved their files to. What was in the ended one's gallery and Library goes there, for only them to
 *  see: nobody chose to show it to the people in that one. Null: they deleted their files for good, so what only they saw
 *  is nobody's to see from now on, and goes by the daily run (library/deleted-teams.ts). What is private to somebody else
 *  goes home to them first, and stays theirs alone. */
export async function endOwnSpace(
  env: Env,
  person: string,
  spaceId: string,
  to: string | null,
): Promise<void> {
  const db = env.MEDIA_DB;
  const from = teamGalleryOwner(spaceId);
  await sendPrivateHome(env, person, spaceId);
  if (to === null) {
    await db.batch([
      db
        .prepare(
          `UPDATE images SET private_to = '${NOBODY}' WHERE owner IN (?1, ?2) AND private_to = ?3`,
        )
        .bind(from, LEFT_PREFIX + from, person),
      db
        .prepare(
          `UPDATE library_items SET private_to = '${NOBODY}'
            WHERE scope = 'team' AND scope_id = ?1 AND private_to = ?2`,
        )
        .bind(spaceId, person),
    ]);
    return;
  }
  // The name the other space's gallery keeps its rows under now: somebody's My Work not converted yet has its own.
  const { into } = await galleryNamed(env, teamGalleryOwner(to));
  // A row private already keeps its person, whoever ends the space.
  await db.batch([
    ...namesOf(from, into).map(([a, b]) =>
      db
        .prepare(
          `UPDATE images SET owner = ?2, private_to = COALESCE(private_to, ?3) WHERE ${freeRows('?1', '?2')}`,
        )
        .bind(a, b, person),
    ),
    db
      .prepare(
        `UPDATE library_items SET scope_id = ?2, private_to = COALESCE(private_to, ?3)
          WHERE scope = 'team' AND scope_id = ?1`,
      )
      .bind(spaceId, to, person),
  ]);
}

// A gallery's rows, and those it let go, from one name to another.
const namesOf = (from: string, to: string): [string, string][] => [
  [from, to],
  [LEFT_PREFIX + from, LEFT_PREFIX + to],
];

/** What only somebody other than `person` sees in the ended space goes to their own, where they find it: they may not be
 *  in the one its files go to. */
async function sendPrivateHome(env: Env, person: string, spaceId: string): Promise<void> {
  const db = env.MEDIA_DB;
  const from = teamGalleryOwner(spaceId);
  const { results } = await db
    .prepare(
      `SELECT private_to AS id FROM images WHERE owner IN (?1, ?2) AND private_to NOT IN (?3, '${NOBODY}')
       UNION SELECT private_to FROM library_items
        WHERE scope = 'team' AND scope_id = ?4 AND private_to NOT IN (?3, '${NOBODY}')`,
    )
    .bind(from, LEFT_PREFIX + from, person, spaceId)
    .all<{ id: string }>();
  for (const { id } of results) {
    const own = await galleryNamed(env, id);
    const home = scopeOfGallery(own);
    // Kept under their bare id it is theirs alone already (gallery.ts).
    const mark = isBareOwner(own.into) ? null : id;
    await db.batch([
      ...namesOf(from, own.into).map(([a, b]) =>
        db
          .prepare(
            `UPDATE images SET owner = ?2, private_to = ?3 WHERE ${freeRows('?1', '?2')} AND private_to = ?4`,
          )
          .bind(a, b, mark, id),
      ),
      db
        .prepare(
          `UPDATE library_items SET scope = ?1, scope_id = ?2, private_to = ?3
            WHERE scope = 'team' AND scope_id = ?4 AND private_to = ?5`,
        )
        .bind(home.scope, home.scopeId, mark, spaceId, id),
    ]);
  }
}
