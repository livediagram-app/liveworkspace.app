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
// door in the logs. With `enoughAlone`, accounts out of reach is not yet `unavailable`: the index is asked with no
// teams, and a grant that passes stands (teams only widen access, so what they reach without any they reach with
// them); a grant that fails it, or a refusal, may only lack the team, so it is `unavailable`.
export async function grantNow(
  env: Env,
  planId: string,
  personId: string,
  tag: string,
  enoughAlone?: (grant: GrantResponse) => boolean,
): Promise<GrantResponse | 'refused' | 'unavailable'> {
  // Only an account is in teams: a guest has none to ask for.
  const teams = isAccountId(personId) ? await teamsNow(env, personId, tag) : [];
  if (teams !== null) return grantWith(env, planId, personId, teams, tag);
  if (!enoughAlone) return 'unavailable';
  const own = await grantWith(env, planId, personId, [], tag);
  return typeof own !== 'string' && enoughAlone(own) ? own : 'unavailable';
}

// The person's teams as accounts has them, or null when it can't say.
async function teamsNow(env: Env, personId: string, tag: string): Promise<string[] | null> {
  const credentials = accountCredentials(env);
  if (!credentials) return null;
  try {
    return (await readAccountTeams(credentials, personId)).map((t) => t.id);
  } catch (error) {
    console.warn(`[${tag}] teams_failed`, { error: String(error) });
    return null;
  }
}

async function grantWith(
  env: Env,
  planId: string,
  personId: string,
  teams: string[],
  tag: string,
): Promise<GrantResponse | 'refused' | 'unavailable'> {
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
