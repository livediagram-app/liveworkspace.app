// This app's one-time milestone emails (docs/specs/014-identity/transactional-email.md). liveworkspace keeps which
// milestone emails this app has already sent (liveworkspace/docs/specs/003-accounts/accounts.md "Sign-ups and
// milestones per app"). Guests have none.

import {
  claimMilestone as claimAccountMilestone,
  type Milestone,
} from '@liveworkspace/auth-client';
import { isAccountIdShape } from '@livehuddle/api-schema';
import { accountCredentials } from '../auth/accounts';
import type { Env } from '../types';

// Claims a one-time milestone email before it is sent: true for the first claim only, so a burst of
// saves at the milestone sends one. False on any failure, so a doubt never sends twice.
export async function claimMilestone(
  env: Env,
  ownerId: string,
  milestone: Milestone,
): Promise<boolean> {
  const credentials = accountCredentials(env);
  if (!credentials || !isAccountIdShape(ownerId)) return false;
  try {
    return await claimAccountMilestone(credentials, { userId: ownerId, milestone });
  } catch (err) {
    console.warn('[emails] milestone_claim_failed', { milestone, error: String(err) });
    return false;
  }
}
