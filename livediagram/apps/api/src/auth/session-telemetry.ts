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
import { signupChannelFromCookies } from '@liveworkspace/attribution';
import type { Env } from '../types';
import { accountCredentials } from './accounts';
import { reportServerEvent, reportServerEvents, telemetryEnabled } from '../server-telemetry';

type AuthSighting = 'SignedUp' | 'SignedIn' | null;

// Records the sighting and reports the event it amounts to. Returns what was
// counted, for tests. Never throws.
export async function reportSignIn(
  env: Env,
  userId: string,
  request?: Request,
): Promise<AuthSighting> {
  const credentials = accountCredentials(env);
  if (!credentials) return null;
  try {
    const action = (await recordSighting(credentials, userId)) ? 'SignedUp' : 'SignedIn';
    if (!telemetryEnabled(env)) return null;
    await reportSession(env, action, request);
    return action;
  } catch {
    return null;
  }
}

// A sign-up goes with the channel of this browser's first touch on the app, in the same batch, so the channels add
// up to the sign-ups (liveworkspace/docs/specs/008-telemetry/telemetry.md "Where sign-ups come from"). Only the
// channel token leaves: never the cookie's source, campaign or referrer.
async function reportSession(
  env: Env,
  action: 'SignedUp' | 'SignedIn',
  request: Request | undefined,
): Promise<void> {
  if (action === 'SignedIn') return reportServerEvent(env, 'Session', 'SignedIn');
  return reportServerEvents(env, [
    { category: 'Session', action: 'SignedUp', type: null },
    {
      category: 'Session',
      action: 'Attributed',
      type: signupChannelFromCookies(request?.headers.get('Cookie')),
    },
  ]);
}
