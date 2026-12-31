// What moving a file between spaces does (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Moving a folder
// to another space"): who may, whose it is there, and what goes with it. One file's move (items/item-routes.ts) and a
// folder's (folder-moves.ts) both come here, so a file in a folder ends with exactly the access it would have had moved
// on its own.

import { accountsPersonTeams, type PersonTeams } from './accounts-access';
import type { Person } from './auth';
import { askNewOrganisation, movedCourseStatements, personalCourseStatement } from './courses';
import type { Env } from './env';
import { inTeamNow } from './fresh-teams';
import { forbidden } from './http';
import { keepMadeSpaces } from './item-call-sweep';
import { myWorkId, placeOf } from './my-work';
import type { ItemRow } from './rows';

/** Whether `person` may move what is in `from` to `to`, each a space as they name it (null: their own My Work): joined
 *  membership of each. Null for yes, else the refusal. A token's claim can be older than a removal, so accounts is asked
 *  who is in what now; while it can't say, the claim stands, as on every route. An app or a service acting for someone
 *  has checked their teams itself. */
export async function mayMoveBetween(
  env: Env,
  person: Person,
  from: string | null,
  to: string | null,
  personTeams: PersonTeams = accountsPersonTeams(env),
): Promise<Response | null> {
  const spaces = [from, to].filter((s): s is string => s !== null && s !== myWorkId(person.id));
  for (const space of spaces)
    if (!(await inTeamNow(env, person, space))) return forbidden('not_team_member');
  if (spaces.length === 0 || person.kind !== 'account' || person.app || person.drive) return null;
  const now = await personTeams(person.id);
  return now && spaces.some((s) => !now.has(s)) ? forbidden('not_team_member') : null;
}

export type Placed = { ownerId: string; teamId: string | null; scope: string };

/** Whose a file or folder is, and where, once `personId` has moved it to `to`. Leaving a team for their own My Work, it
 *  becomes the mover's; into someone else's, that person's (my-work.ts). Out of someone's My Work into a team, it is the
 *  mover's there: its old owner may not be in that team. Between teams it keeps its owner. */
export function placedAfterMove(
  personId: string,
  row: Pick<ItemRow, 'owner_id' | 'team_id'>,
  to: string | null,
): Placed {
  const place = placeOf(personId, to);
  const handed = place.teamId === null || row.team_id === null;
  return { ...place, ownerId: handed ? place.ownerId : row.owner_id };
}

/** A file's move, as what follows it reads it. */
export type MovedItem = { id: string; fromOwnerId: string; ownerId: string };

// These items' public links (a Community post's), where each is its new owner's now.
const dropPublicLinks = (db: D1Database, moved: readonly MovedItem[]): D1PreparedStatement =>
  db
    .prepare(
      `DELETE FROM share_links WHERE public = 1 AND item_id IN (
         SELECT i.id FROM json_each(?) m JOIN items i ON i.id = json_extract(m.value, '$[0]')
          WHERE i.owner_id = json_extract(m.value, '$[1]'))`,
    )
    .bind(JSON.stringify(moved.map((m) => [m.id, m.ownerId])));

/** The statements that go in the batch moving these items from the team `fromTeamId` to `toTeamId` (null: no team),
 *  after their rows. `archived`: they come out of Archived. */
export function movedItemStatements(
  db: D1Database,
  moved: readonly MovedItem[],
  fromTeamId: string | null,
  toTeamId: string | null,
  archived = false,
): D1PreparedStatement[] {
  const ids = moved.map((m) => m.id);
  const handed = moved.filter((m) => m.ownerId !== m.fromOwnerId);
  return [
    // Into another team: their courses are asked of that team now, never of the one they left.
    ...(toTeamId && toTeamId !== fromTeamId ? movedCourseStatements(db, ids, toTeamId) : []),
    // Out of a team, or out of Archived, into someone's own work: of no team.
    ...(!toTeamId && (fromTeamId || archived)
      ? [personalCourseStatement(db, JSON.stringify(ids))]
      : []),
    // Now someone else's: a Community post was its author's to make, so its public link goes with them
    // (007-community/community.md "Keeping in step"). Only once the move has landed.
    ...(handed.length > 0 ? [dropPublicLinks(db, handed)] : []),
    // Moved: a Space made by Call is its owner's own now, kept when its call ends (item-calls.md).
    keepMadeSpaces(db, ids),
  ];
}

/** What follows once these items are in the team `teamId`, off the request's path. */
export const afterMovedToTeam = (
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void,
  ids: readonly string[],
  teamId: string,
): void =>
  waitUntil(
    askNewOrganisation(env, ids, teamId).catch((err: unknown) =>
      console.warn('[index] moved courses not asked', { error: String(err) }),
    ),
  );
