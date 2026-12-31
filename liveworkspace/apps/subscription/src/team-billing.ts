// Every owner here is the one its rows are under (src/spaces.ts): `p:` is a My Work not converted yet.
//
// Who may change a team's billing (subscription.md "Billing"): its admins may subscribe it, and whoever's card pays may
// open its billing page, as accounts has them at this moment.

import { organisationIdOf, parseOwnerScope, type PayerScope } from '@liveworkspace/subscription';
import type { Env } from './env';
import { refusal } from './http';
import { organisationAdminRefusal } from './organisations';
import { payerStandingNow } from './payers/leaving';
import { mayManage } from './payers/rules';
import type { PayerRow } from './payers/store';
import { teamAdminNow } from './seats';

/**
 * Why `userId` may not change a team's billing now, or null when they may (and for a person's own). The token's
 * claim is up to fifteen minutes old, so accounts is asked: someone no longer an admin is refused, and when accounts
 * cannot say the request is refused to be tried again, never let through on the claim.
 */
export async function teamBillingRefusal(
  env: Env,
  owner: PayerScope,
  userId: string,
  now: number,
): Promise<Response | null> {
  // An organisation's billing is its admins' (subscription.md "Organisations").
  const organisation = organisationIdOf(owner);
  if (organisation) return organisationAdminRefusal(env, organisation, userId);
  const parsed = parseOwnerScope(owner);
  if (parsed?.kind !== 'team') return null;
  const standing = await teamAdminNow(env, parsed.id, userId, now);
  if (standing === 'admin') return null;
  return standing === 'not_admin'
    ? refusal('not_team_admin')
    : refusal('accounts_unavailable', { 'Retry-After': '5' });
}

/**
 * Why `userId` may not open a billing page now, or null when they may (subscription.md "Whose card pays"): whoever's card
 * pays, an admin or not, as long as accounts says they are still in the space. Where nobody knows who pays, any admin, as
 * before that was kept. A person's own is theirs.
 */
export async function portalRefusal(
  env: Env,
  owner: PayerScope,
  userId: string,
  payer: PayerRow | null,
  now: number,
): Promise<Response | null> {
  // Its owner's alone. Put back after somebody else's card took it over, it is not theirs to open: the page shows whose
  // card it is.
  if (owner.startsWith('p:') && payer?.account && payer.account !== userId)
    return refusal('not_payer');
  if (owner.startsWith('p:') || !payer?.account) return teamBillingRefusal(env, owner, userId, now);
  if (!mayManage(payer, userId, false)) {
    // Someone with no part in the space learns only that it isn't theirs, never that somebody else pays.
    return (await teamBillingRefusal(env, owner, userId, now)) ?? refusal('not_payer');
  }
  const standing = await payerStandingNow(env, payer);
  if (standing === 'unknown') return refusal('accounts_unavailable', { 'Retry-After': '5' });
  return standing === 'gone' ? refusal('not_payer') : null;
}
