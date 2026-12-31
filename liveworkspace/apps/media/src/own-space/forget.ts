// An account closed (liveworkspace/docs/specs/006-media/media.md "Owners"): each app says so, and what is kept as that
// person's alone goes. Safe to repeat.

import type { Env } from '../env';
import { deleteOwnerRows } from '../images';
import { deleteOwnerItems } from '../library/store';
import { ownSpaceRow } from './gallery';

/** Deletes them, and answers whose bytes go. Once the person is converted their pictures are a space's: other people may
 *  be in it and its files may place them, so none goes here. A space that closes with the account loses its pictures by
 *  the deleted teams' run, and one nobody else saw goes by the daily sweep once nothing places it. */
export async function forgetPictures(env: Env, owner: string): Promise<string[]> {
  const row = await ownSpaceRow(env, owner);
  const converted = typeof row?.converted_at === 'number';
  const ids = converted ? [] : await deleteOwnerRows(env, owner);
  await deleteOwnerItems(env, owner);
  await env.MEDIA_DB.batch([
    env.MEDIA_DB.prepare('DELETE FROM own_space_undo WHERE person_id = ?').bind(owner),
    // Converted, it stays: the space made for them may live on, and it is what says how its gallery is kept.
    env.MEDIA_DB.prepare(
      'DELETE FROM own_spaces WHERE person_id = ? AND converted_at IS NULL',
    ).bind(owner),
  ]);
  return ids;
}
