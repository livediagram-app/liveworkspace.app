// The sign-up count and Session·SignedUp / Session·SignedIn (docs/specs/017-telemetry/telemetry.md).
//
// Counted where a sign-in completes: the /api/auth/callback that swaps the
// accounts Worker's code for tokens (routes/auth.ts). That runs exactly once
// per completed sign-in, so token refreshes, reloads and autosaves never count.
//
//   - An account this app has never seen is a sign-up: count SignedUp, and
//     NOT SignedIn as well.
//   - Otherwise it is a sign-in of an existing account: count SignedIn.
//
// "Never seen" is per app, and liveworkspace keeps it (liveworkspace/docs/specs/003-accounts/accounts.md "Sign-ups and
// milestones per app", recordSighting): an account made on livedocuments that signs in to livediagram
// for the first time counts as a livediagram sign-up. The sighting is recorded whether or not
// telemetry is on, since this app's milestone emails can only be claimed for an account it has seen.

import { recordSighting } from '@liveworkspace/auth-client';
import type { SignInMethodToken } from '@liveworkspace/auth-client/sign-in-methods';
import { signupChannelFromCookies } from '@liveworkspace/attribution';
import type { Env } from '../types';
import { accountCredentials } from './accounts';
import { reportServerEvents, telemetryEnabled } from '../server-telemetry';

type AuthSighting = 'SignedUp' | 'SignedIn' | null;

// Records the sighting and reports the event it amounts to. Returns what was
// counted, for tests. Never throws.
export async function reportSignIn(
  env: Env,
  userId: string,
  request?: Request,
  sessionId?: string | null,
): Promise<AuthSighting> {
  const credentials = accountCredentials(env);
  if (!credentials) return null;
  try {
    const counting = telemetryEnabled(env);
    const { first, method } = await recordSighting(credentials, {
      userId,
      sessionId: counting ? sessionId : null,
    });
    if (!counting) return null;
    const action = first ? 'SignedUp' : 'SignedIn';
    await reportSession(env, action, method, request);
    return action;
  } catch {
    return null;
  }
}

// A sign-up goes with the channel of this browser's first touch on the app, in the same batch, so the channels add
// up to the sign-ups (liveworkspace/docs/specs/008-telemetry/telemetry.md "Where sign-ups come from"). Only the
// channel token leaves: never the cookie's source, campaign or referrer. Each also goes with how the person signed
// in, a token of the shared list, so the methods add up too ("How people sign in" there).
async function reportSession(
  env: Env,
  action: 'SignedUp' | 'SignedIn',
  method: SignInMethodToken,
  request: Request | undefined,
): Promise<void> {
  if (action === 'SignedIn') {
    return reportServerEvents(env, [
      { category: 'Session', action: 'SignedIn', type: null },
      { category: 'Session', action: 'SignedInWith', type: method },
    ]);
  }
  return reportServerEvents(env, [
    { category: 'Session', action: 'SignedUp', type: null },
    {
      category: 'Session',
      action: 'Attributed',
      type: signupChannelFromCookies(request?.headers.get('Cookie')),
    },
    { category: 'Session', action: 'SignedUpWith', type: method },
  ]);
}
