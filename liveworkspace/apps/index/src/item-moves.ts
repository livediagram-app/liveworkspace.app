// What moving a file between spaces does (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Moving a folder
// to another space"): who may, whose it is there, and what goes with it. One file's move (items/item-routes.ts) and a
// folder's (folder-moves.ts) both come here, so a file in a folder ends with exactly the access it would have had moved
// on its own.

import { accountsPersonTeams, type PersonTeams } from './accounts-access';
import { ownSpaceOf, type Person } from './auth';
import { askNewOrganisation, movedCourseStatements, personalCourseStatement } from './courses';
import type { Env } from './env';
import { inTeamNow } from './fresh-teams';
import { forbidden } from './http';
import { keepMadeSpaces } from './item-call-sweep';
import { isAccount } from './makers';

import type { Place } from './own-spaces';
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
  const spaces = [from, to].filter((s): s is string => s !== null && s !== ownSpaceOf(person));
  for (const space of spaces)
    if (!(await inTeamNow(env, person, space))) return forbidden('not_team_member');
  if (spaces.length === 0 || person.kind !== 'account' || person.app || person.drive) return null;
  const now = await personTeams(person.id);
  return now && spaces.some((s) => !now.has(s)) ? forbidden('not_team_member') : null;
}

/** Whose a file or folder is in `place`, once `personId` has moved it there (`toOwn`: into their own space). Into their own,
 *  it is theirs. Out of or into a space whose rows are still in the old form (own-spaces.ts), which only its owner's can
 *  be, it is that person's, or the mover's: its old owner may not be where it goes. Between spaces it keeps its maker. */
export function placedAfterMove(
  personId: string,
  row: Pick<ItemRow, 'owner_id' | 'team_id'>,
  place: Place,
  toOwn: boolean,
): Place {
  if (place.teamId === null) return place;
  return { ...place, ownerId: toOwn || row.team_id === null ? personId : row.owner_id };
}

/** Who made the file, where `place` holds it as somebody else's (makers.ts); null where its owner says it. What somebody else
 *  brings there is whoever's it was, or theirs when it comes from a My Work. The owner's own move into their space is not
 *  said here but against the row as it is written (makers.ts `MADE_BY_BACK`). */
export function makerAfterMove(
  personId: string,
  row: Pick<ItemRow, 'owner_id' | 'team_id'>,
  place: Place,
): string | null {
  if (place.teamId !== null || personId === place.ownerId) return null;
  const maker = row.team_id === null ? personId : row.owner_id;
  return maker !== place.ownerId && isAccount(maker) ? maker : null;
}

/** A file's move, as what follows it reads it. */
export type MovedItem = { id: string; fromOwnerId: string; ownerId: string };

/** The statements that go in the batch moving these items from the team `fromTeamId` to `toTeamId` (null: no team),
 *  after their rows. `archived`: they come out of Archived. A Community post's public link stays: the post follows its
 *  file, by the rule of the space it is in now (007-community/community.md "Where the file is now"). */
export function movedItemStatements(
  db: D1Database,
  moved: readonly MovedItem[],
  fromTeamId: string | null,
  toTeamId: string | null,
  archived = false,
): D1PreparedStatement[] {
  const ids = moved.map((m) => m.id);
  return [
    // Into another team: their courses are asked of that team now, never of the one they left.
    ...(toTeamId && toTeamId !== fromTeamId ? movedCourseStatements(db, ids, toTeamId) : []),
    // Out of a team, or out of Archived, into someone's own work: of no team.
    ...(!toTeamId && (fromTeamId || archived)
      ? [personalCourseStatement(db, JSON.stringify(ids))]
      : []),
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
