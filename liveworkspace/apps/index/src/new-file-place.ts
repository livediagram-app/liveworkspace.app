// Where a new file goes when nothing says where (liveworkspace/docs/specs/003-accounts/ending-a-space.md "The default
// space"): the one place that decides it, for every way of making a file. New, a template, a kit, a copy made from a link,
// and what an app's API, the CLI or an assistant makes all come through the index with no place named, and end here.

import { accountsPersonTeams } from './accounts-access';
import type { Person } from './auth';
import type { Env } from './env';
import type { FolderRow } from './folders';
import { conflict } from './http';
import { spaceIdOf } from './my-work';
import { newFileSpace } from './own-spaces-now';
import { haveOwnSpace, ownSpaceRow, placeOf, type Place } from './own-spaces';

/** The refusal a page that can ask its person is answered with: they are out of their default space, so they pick another
 *  and it tries again. */
export const PICK_DEFAULT_SPACE = 'pick_default_space';

type Asked = {
  /** Nothing says where. False: the top of the person's own space, chosen on purpose, which someone with none can't have. */
  unnamed: boolean;
  /** The page can ask (its body's `ask`). */
  canAsk?: boolean;
};

const inOwn = (person: Pick<Person, 'id'>, spaceId: string): Place => ({
  ownerId: person.id,
  teamId: spaceId,
  scope: `t:${spaceId}`,
});

/** The place, or the refusal of a page that can ask. Whoever the file is for reaches it at once: `person` knows the space
 *  from here on, whatever their token says. */
export async function newFilePlace(
  env: Env,
  person: Person,
  { unnamed, canAsk = false }: Asked,
): Promise<Place | Response> {
  // A guest has the one space.
  if (person.kind !== 'account') return placeOf(env, person, null);
  const held = await ownSpaceRow(env, person.id);
  // In the old form theirs is always there. Once it is an ordinary space they may be out of it, and neither their token nor
  // the index need have heard yet, so accounts is asked each time: nothing lands in a space they have just left.
  if (!unnamed && !held) return placeOf(env, person, null);
  const now = await newFileSpace(env, person.id);
  // It can't be asked: theirs alone, never somewhere others would see it. With no space of their own it is kept under the
  // one that is to be, which accounts makes as soon as it hears.
  if (!now) return placeOf(env, person, null);
  const own = async () => {
    if (!held || !now.own) return placeOf(env, person, null);
    person.own = now.own;
    person.teams = person.teams.filter((id) => id !== now.own);
    return inOwn(person, now.own);
  };
  if (!unnamed && now.own) return own();
  if (unnamed && canAsk && now.ask) return conflict(PICK_DEFAULT_SPACE);
  if (now.spaceId === null) return own();
  if (!person.teams.includes(now.spaceId)) person.teams.push(now.spaceId);
  return placeOf(env, person, now.spaceId);
}

/** The place of a file that was theirs alone until now (kept in one browser, or the old app's), or is about someone
 *  (isPrivateFile): always a space of their own, made for them when they have none. Nobody is there to ask, so never their default, which others may see into. */
export async function ownPlace(env: Env, person: Person): Promise<Place> {
  await haveOwnSpace(env, person);
  return placeOf(env, person, null);
}

/** The place of a file an app makes for someone in a folder it names alone (a kit's part): the folder's own space, once
 *  accounts says they are in it now. Null for a folder they don't reach. */
export async function folderPlace(
  env: Env,
  person: Person,
  folder: Pick<FolderRow, 'owner_id' | 'team_id' | 'scope'>,
): Promise<Place | null> {
  const space = spaceIdOf(folder);
  if (!person.app || space === null) return null;
  const now = await accountsPersonTeams(env)(person.id);
  if (!now?.has(space)) return null;
  if (!person.teams.includes(space)) person.teams.push(space);
  return placeOf(env, person, space);
}
