// The invitation emails one person sends a day (liveworkspace/docs/specs/003-accounts/accounts.md "A person's day of
// invitations"): an invitation carries the sender's and the team's names to any address typed in, so without a limit
// one account's teams, 50 of 200 people, or an organisation's 200, would make it a bulk mailer. Counted in the
// person's own store (workbench/store.ts), which outlives the teams, so deleting one gives nothing back.
import type { Env } from '../env.ts';
import { workbenchStoreOf } from '../workbench/store-stub.ts';
import { fail } from './shared.ts';

// The largest Import From CSV still goes in one press.
export const INVITE_EMAILS_PER_DAY = 1_000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The refusal past it. */
export const inviteDaySpent = () => fail(429, 'invite_limit_reached');

/** Takes `count` invitation emails from the person's day: all of them, or none and false. True where the store isn't
 *  bound (a development Worker without it). */
export async function takeInviteEmails(
  env: Pick<Env, 'WORKBENCH'>,
  personId: string,
  count = 1,
  now = Date.now(),
): Promise<boolean> {
  if (!env.WORKBENCH || count < 1) return true;
  if (count > INVITE_EMAILS_PER_DAY) return false;
  const taken = await workbenchStoreOf(env.WORKBENCH, personId).takeQuota({
    personId,
    kind: 'accounts:team-invite',
    max: INVITE_EMAILS_PER_DAY,
    windowMs: DAY_MS,
    now,
    count,
    whole: true,
  });
  return taken === count;
}
