// Which space a row is in, in either form (own-spaces.ts; liveworkspace/docs/specs/003-accounts/blueprints/own-space.md):
// an item or folder with no team is in the space made for its owner. Everything that turns one into the other is here.

import { myWorkId, myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { ownSpaceOf, privateArchiveScope, type Person } from './auth';

export { myWorkId, myWorkOwner };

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

/** Whether a row is in the person's own space, in either form, or is theirs alone. */
export const isInOwnSpace = (row: Placed, person: Pick<Person, 'id' | 'own'>): boolean =>
  (row.team_id === null && row.owner_id === person.id) || spaceIdOf(row) === ownSpaceOf(person);

/** A row's space as `person` names it: null for their own, as it always was. */
export const spaceSeenBy = (
  row: Placed,
  person: Pick<Person, 'id' | 'own'> | null,
): string | null => (person && isInOwnSpace(row, person) ? null : spaceIdOf(row));
