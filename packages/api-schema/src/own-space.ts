// A person's own space (liveworkspace/docs/specs/003-accounts/own-space.md): the one a request that names no space
// means. It is an ordinary space, told apart by what accounts says of it (`own` on the teams claim), never by its id.
// Until an account is converted, no claim says so, and its own space is `my_<accountId>`, whose files name no team.

import { itemSpaceId, myWorkId } from './my-work';

/** A space in a teams claim, as far as this needs it. */
export type OwnClaim = { id: string; own?: true };

type Teams<T extends OwnClaim> = readonly T[] | null | undefined;

/** The id of `personId`'s own space. */
export const ownSpaceIdOf = (personId: string, teams: Teams<OwnClaim>): string =>
  teams?.find((team) => team.own)?.id ?? myWorkId(personId);

/** The person's own space by its name, as an answer about their spaces gives it: null until they are converted. */
export const ownSpaceOf = (
  teams: Teams<OwnClaim & { name: string }>,
): { id: string; name: string } | null => {
  const own = teams?.find((team) => team.own);
  return own ? { id: own.id, name: own.name } : null;
};

/** The spaces in a claim beside the person's own: what a list of someone's teams shows. */
export const otherSpaces = <T extends OwnClaim>(teams: Teams<T>): T[] =>
  (teams ?? []).filter((team) => !team.own);

/** Whether a space is a guest's: nobody else is in it, and it never pays. */
export const isGuestSpace = (spaceId: string | null | undefined): boolean =>
  spaceId?.startsWith(myWorkId('guest_')) ?? false;

/** An item's space as an answer names it to `personId`: null for their own, as it always was, so an older client never
 *  takes their own files for a team's; its id to everyone else, and for an item in no space. */
export function teamIdSeenBy(
  item: { ownerId?: string | null; teamId?: string | null },
  personId: string | null | undefined,
  teams: Teams<OwnClaim>,
): string | null {
  const teamId = item.teamId ?? null;
  if (teamId === null || !personId) return teamId;
  return itemSpaceId(item) === ownSpaceIdOf(personId, teams) ? null : teamId;
}
