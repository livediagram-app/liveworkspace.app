// A shared My Work in the index (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "A shared My Work"): on the
// wire it is a team called `my_<ownerId>`; a row in it stays its owner's own (`owner_id` them, `team_id` null, scope
// `p:<owner>`), and its id is never stored. Everything that turns one into the other is here.

import { myWorkId, myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { privateArchiveScope, scopeOf } from './auth';

export { myWorkId, myWorkOwner };

/** What a row made by `personId` in `teamId` stores: a team's names its maker and the team; one in a My Work, its
 *  owner and no team. */
export function placeOf(
  personId: string,
  teamId: string | null,
): { ownerId: string; teamId: string | null; scope: string } {
  const owner = teamId === null ? personId : myWorkOwner(teamId);
  return owner === null
    ? { ownerId: personId, teamId, scope: scopeOf(personId, teamId) }
    : { ownerId: owner, teamId: null, scope: scopeOf(owner, null) };
}

type Placed = {
  owner_id: string;
  team_id: string | null;
  archived_at?: number | null;
  scope?: string;
};

/** Whether an archived row is its owner's alone rather than its space's (auth.ts `privateArchiveScope`): archived before
 *  each space had an Archive, or given back by a deleted one. A row read without its scope counts as theirs alone, so a
 *  query that forgets it can only show too little. */
export const isOwnersAlone = (row: Placed): boolean =>
  row.archived_at != null &&
  row.team_id === null &&
  (row.scope === undefined || row.scope === privateArchiveScope(row.owner_id));

/** The team whose members reach a row: its own, or its owner's My Work, archived or not. Null for an archived one that
 *  is its owner's alone. */
export const spaceIdOf = (row: Placed): string | null =>
  row.team_id ?? (isOwnersAlone(row) ? null : myWorkId(row.owner_id));

/** A row's space as `personId` names it: null for their own My Work, as it always was. */
export const spaceSeenBy = (row: Placed, personId: string | null): string | null =>
  row.team_id === null && row.owner_id === personId ? null : spaceIdOf(row);
