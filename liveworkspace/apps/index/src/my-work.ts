// A shared My Work in the index (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "A shared My Work"): on the
// wire it is a team called `my_<ownerId>`; a row in it stays its owner's own (`owner_id` them, `team_id` null, scope
// `p:<owner>`), and its id is never stored. Everything that turns one into the other is here.

import { myWorkId, myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { scopeOf } from './auth';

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

type Placed = { owner_id: string; team_id: string | null; archived_at?: number | null };

/** The team whose members reach a row: its own, or its owner's My Work. Null for what is in their Archived, which is
 *  nobody else's. */
export const spaceIdOf = (row: Placed): string | null =>
  row.team_id ?? (row.archived_at == null ? myWorkId(row.owner_id) : null);

/** A row's space as `personId` names it: null for their own My Work, as it always was. */
export const spaceSeenBy = (row: Placed, personId: string | null): string | null =>
  row.team_id === null && row.owner_id === personId ? null : spaceIdOf(row);
