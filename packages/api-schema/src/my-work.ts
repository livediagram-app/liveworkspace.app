// Someone's My Work with other people in it (liveworkspace/docs/specs/003-accounts/accounts.md "Sharing My Work"): its
// one id, made from its owner's account, wherever a team's id would name a space. No item or folder row ever stores it:
// they keep their owner and a null team.

const PREFIX = 'my_';

/** The id of `accountId`'s My Work, as a token's `teams` claim and the teams routes name it. */
export const myWorkId = (accountId: string): string => `${PREFIX}${accountId}`;

/** Whose My Work an id names, or null for any other space's. */
export function myWorkOwner(spaceId: string | null | undefined): string | null {
  return spaceId?.startsWith(PREFIX) && spaceId.length > PREFIX.length
    ? spaceId.slice(PREFIX.length)
    : null;
}

/** The space a stored item is in: its team, or its owner's My Work when it has none. Null for a guest's item, or one whose
 *  owner isn't known: it is in no space, and nobody's My Work stands in for it. */
export function itemSpaceId(item: {
  ownerId?: string | null;
  teamId?: string | null;
}): string | null {
  if (item.teamId) return item.teamId;
  return item.ownerId?.startsWith('user_') ? myWorkId(item.ownerId) : null;
}
