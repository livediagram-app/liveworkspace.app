// Who is in a space now, as accounts answers (liveworkspace/docs/specs/003-accounts/own-space.md): what an app's
// `teamPeople` reads, for its emails, notifications and pickers.
//
// A space made for a person that accounts holds no record of is theirs alone, as it was before it had one: a guest's,
// which never has any, and one put back. Only accounts saying there is none means that. An answer that didn't come is
// thrown as for any space, and one that leaves the person out stands: somebody taken out of the space made for them is
// told nothing of what is in it.

import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { isGuestSpace } from '@liveworkspace/api-schema/own-space';
import {
  readTeamPeople,
  type ClientCredentials,
  type TeamPerson,
} from '@liveworkspace/auth-client';

const alone = (spaceId: string, personId: string): TeamPerson => ({
  id: spaceId,
  userId: personId,
  // Not known here: whoever sends to them asks accounts by their id.
  email: '',
  name: null,
  role: 'admin',
  status: 'joined',
  color: null,
});

/** The people in a space, joined and invited, or null for no such space. Throws when accounts doesn't answer. */
export async function readSpacePeople(
  credentials: ClientCredentials,
  spaceId: string,
  fetcher?: typeof fetch,
): Promise<TeamPerson[] | null> {
  const owner = myWorkOwner(spaceId);
  if (owner !== null && isGuestSpace(spaceId)) return [alone(spaceId, owner)];
  const read = await readTeamPeople(credentials, spaceId, fetcher);
  if (read) return read.members;
  return owner === null ? null : [alone(spaceId, owner)];
}
