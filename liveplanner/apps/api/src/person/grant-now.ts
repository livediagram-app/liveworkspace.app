// What the index grants a person on a plan at this moment, for a door with nobody signed in (a calendar feed's link, a
// published site's Contact form): their teams from accounts now, then their grant from the index now, with the app's
// key and no share link. The index takes the teams an app names for a person as they are, so they must be asked for
// here. Neither answer comes from a cache: a remembered team, or `requestGrant`'s kept grant, would outlive a removal.

import { isAccountId, readAccountTeams } from '@liveworkspace/auth-client';
import { IndexError, type GrantResponse } from '@liveworkspace/index-client';
import { accountCredentials } from '../auth/accounts';
import { indexFor } from '../index-service';
import type { Env } from '../types';

// `refused`: the index says they can't open it; `unavailable`: accounts or the index could not say. `tag` names the
// door in the logs.
export async function grantNow(
  env: Env,
  planId: string,
  personId: string,
  tag: string,
): Promise<GrantResponse | 'refused' | 'unavailable'> {
  let teams: string[] = [];
  // Only an account is in teams: a guest has none to ask for.
  if (isAccountId(personId)) {
    const credentials = accountCredentials(env);
    if (!credentials) return 'unavailable';
    try {
      teams = (await readAccountTeams(credentials, personId)).map((t) => t.id);
    } catch (error) {
      console.warn(`[${tag}] teams_failed`, { error: String(error) });
      return 'unavailable';
    }
  }
  const index = indexFor(env, { kind: 'delegate', personId, teams });
  if (!index) return 'unavailable';
  try {
    return await index.grant(planId, null);
  } catch (error) {
    if (error instanceof IndexError && error.status < 500) return 'refused';
    console.warn(`[${tag}] index_failed`, { error: String(error) });
    return 'unavailable';
  }
}
