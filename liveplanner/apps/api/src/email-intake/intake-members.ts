// Who a Plan Members address takes mail from (docs/specs/026-plan/email-to-board.md "Which mail is taken" step 7):
// the verified address of a personal plan's owner, or those of a team plan's joined members, asked of accounts on
// every message, never kept. A team plan's maker is one of its members like anyone else: once they leave or are
// removed, their mail is refused (@liveworkspace/index-app item-readers.ts, the rule every notification follows). Unlike the notification reads, a fault here is said, so the message is refused rather than let in.
import { accountEmails, isAccountId } from '@liveworkspace/auth-client';
import { isOut, ownersSpace, readSpacePeople } from '@liveworkspace/index-app';
import { accountCredentials } from '../auth/accounts';
import type { Env } from '../types';

/** The plan's members' addresses, lower-cased, or 'unavailable' when accounts can't say. */
export async function planMemberAddresses(
  env: Env,
  ownerId: string,
  teamId: string | null,
): Promise<Set<string> | 'unavailable'> {
  const credentials = accountCredentials(env);
  if (!credentials) return 'unavailable';
  try {
    const joined = teamId
      ? ((await readSpacePeople(credentials, teamId)) ?? []).filter((m) => m.status === 'joined')
      : [{ userId: ownerId, email: '' }];
    // The plan's own copy of its space can be older than its owner's leaving it.
    const own = ownersSpace({ ownerId, teamId });
    if (own !== null && isOut(await readSpacePeople(credentials, own), ownerId)) return new Set();
    const out = new Set<string>();
    // A space accounts has no record of names its one person without an address, as a plan that names no space does.
    const unnamed: string[] = [];
    for (const { userId, email } of joined) {
      if (!userId) continue;
      if (email) out.add(email.toLowerCase());
      else if (isAccountId(userId)) unnamed.push(userId);
    }
    if (unnamed.length > 0)
      for (const address of Object.values(await accountEmails(credentials, unnamed)))
        out.add(address.toLowerCase());
    return out;
  } catch (error) {
    console.warn('[email-intake] members_unavailable', { error: String(error) });
    return 'unavailable';
  }
}
