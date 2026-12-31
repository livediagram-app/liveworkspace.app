// Who is charged for an item's usage: the ONE rule every app's Worker follows (subscription.md "Who pays for an
// item"). An item's head (its owner and team, as the index names them) is one of three things:
//
//   - `owner`: an item in a space, which is what pays: its team, or `my_<owner>` for one that names none
//     (liveworkspace/docs/specs/003-accounts/own-space.md). The subscription service is asked about its scope. Never `p:`:
//     that is a person, and means whichever space is their own now, which this item may not be in.
//   - `guest`: a guest's item, or one in a guest's space, whatever team it names. It gets Free's limits, enforced where the item lives, and the
//     service is NEVER told of it: no entitlement read, no spend, no gauge, no report. A guest id is minted by a
//     browser, so a scope made from one would hand every fresh guest an allowance and a meter row of its own.
//   - `nobody`: a head that names no owner at all (one from before owners were named): nothing can be counted.
//
// Nothing here reads a request: only what the index (or the item's own row) says of the item.
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { isGuestSpace } from '@liveworkspace/api-schema/own-space';
import { isOwnerScope, teamScope, type OwnerScope } from './owner';
import { limitsFor, type LimitKey, type Limits } from './tiers';

/** An account's id, as against a guest's (`guest_…`): the accounts service mints every one with this prefix. */
const ACCOUNT_ID_PREFIX = 'user_';

export type ItemPayer =
  { kind: 'owner'; scope: OwnerScope } | { kind: 'guest' } | { kind: 'nobody' };

export type ItemHead = { owner?: string | null; team?: string | null };

const GUEST: ItemPayer = { kind: 'guest' };
const NOBODY: ItemPayer = { kind: 'nobody' };

/** Who pays for the item `head` names: the space it is in, whoever made it. A guest's is told apart first, since it is in
 *  a space by name too (`my_guest_…`). */
export function itemPayer(head: ItemHead): ItemPayer {
  const space = head.team || (head.owner ? myWorkId(head.owner) : null);
  if (space === null) return NOBODY;
  if (isGuestSpace(space) || (head.owner && isGuestSpace(myWorkId(head.owner)))) return GUEST;
  if (!head.team && !head.owner?.startsWith(ACCOUNT_ID_PREFIX)) return GUEST;
  const scope = teamScope(space);
  return isOwnerScope(scope) ? { kind: 'owner', scope } : NOBODY;
}

/** The scope the subscription service is asked about for the item, or null for a guest's item and nobody's. */
export function itemPayerScope(head: ItemHead): OwnerScope | null {
  const payer = itemPayer(head);
  return payer.kind === 'owner' ? payer.scope : null;
}

/** The limits a guest's item gets: Free's own, as this build has them (never the service's word). The account-wide
 *  ones bound that one item: nothing is counted against an account, as a guest has none. */
export const GUEST_LIMITS: Limits = limitsFor('free');

/** One of a guest's item's limits. */
export function guestLimit<K extends LimitKey>(key: K): Limits[K] {
  return GUEST_LIMITS[key];
}
