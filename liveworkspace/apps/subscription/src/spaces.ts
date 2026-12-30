// A space's two names (subscription.md "Spaces"): the id accounts and a token's `teams` claim know it by, and the owner
// its subscription is kept under. Any space but a My Work is `t:<id>`. Someone's My Work is their own (`p:<accountId>`),
// and accounts names it `my_<accountId>` once other people are in it.

import { myWorkId, myWorkOwner } from '@liveworkspace/api-schema/my-work';
import {
  isPayerScope,
  parseOwnerScope,
  personScope,
  teamScope,
  type OwnerScope,
  type PayerScope,
} from '@liveworkspace/subscription';

/** The owner a space's subscription is kept under. */
export function ownerOfSpace(spaceId: string): OwnerScope {
  const account = myWorkOwner(spaceId);
  return account ? personScope(account) : teamScope(spaceId);
}

/** The id accounts knows an owner's space by, for asking who is in it. */
export function spaceOfOwner(owner: OwnerScope): string {
  const { kind, id } = parseOwnerScope(owner)!;
  return kind === 'person' ? myWorkId(id) : id;
}

/** The payer a request names, or null for what is not one. A My Work named as a team is its owner's: there is one
 *  subscription for it, and one pool. */
export function payerNamed(value: unknown): PayerScope | null {
  if (!isPayerScope(value)) return null;
  return value.startsWith('t:') ? ownerOfSpace(value.slice(2)) : value;
}

/** `payerNamed` for a space's owner only: an organisation owns nothing. */
export function ownerNamed(value: unknown): OwnerScope | null {
  const payer = payerNamed(value);
  return payer && !payer.startsWith('o:') ? (payer as OwnerScope) : null;
}
