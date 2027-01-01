// A team made or joined since the caller's access token was minted (liveworkspace/docs/specs/004-index/one-explorer-contracts.md
// "Teams"): the token's `teams` claim is up to 15 minutes old, so when a request names a team the claim does not
// hold, the index asks accounts for the person's teams as they are now (`POST /api/account/index/teams`, with the
// key the two share) and the team is usable at once. @liveworkspace/index-app's team access does the asking and
// remembering: only a miss asks, a burst of misses is one call, and when accounts can't be reached the claim
// stands. A claim is never narrowed here.

import { createTeamAccess, type TeamReader } from '@liveworkspace/index-app';
import { accountsFetch, deadlineSignal, readTeamsClaim } from '@liveworkspace/auth-client';
import { ownSpaceOf, scopesOf, spaceScopes, type Person } from './auth';
import { accountsUrl, type Env } from './env';
import { myWorkId, spaceIdOf } from './my-work';
import { ownSpaceRow } from './own-spaces';

const access = createTeamAccess();

// How long a miss waits on accounts before the token's claim stands: it is on a request's path.
export const FRESH_TEAMS_TIMEOUT_MS = 3_000;

export function clearFreshTeamsForTests(): void {
  access.clearForTests();
}

function readerFor(env: Env): TeamReader | null {
  const key = env.MERGE_KEY?.trim();
  if (!key) return null;
  return async (userId) => {
    // Over the ACCOUNTS binding (a fetch to accounts' public route can stall), the public route without one.
    const res = await accountsFetch(env.ACCOUNTS)(`${accountsUrl(env)}/api/account/index/teams`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
      signal: deadlineSignal(FRESH_TEAMS_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`accounts teams ${res.status}`);
    return readTeamsClaim(((await res.json()) as { teams?: unknown }).teams) ?? [];
  };
}

// Whether `person` is in `teamId`, adding it to their teams for the rest of the request when accounts says
// they are now. Accounts only: a guest has no teams, an app's delegated person carries the teams the app
// checked (the app asks the same way, @liveworkspace/index-app teams.ts), and the Drive mirror reaches no team.
export async function inTeamNow(env: Env, person: Person, teamId: string): Promise<boolean> {
  if (teamId === person.own || person.teams.includes(teamId)) return true;
  // The space made for them, while what they have in it is in the old form: theirs, by the name others know it by.
  // Converted, they are in it only as anybody is.
  if (teamId === myWorkId(person.id) && !(await ownSpaceRow(env, person.id))) return true;
  if (person.kind !== 'account' || person.app || person.drive || person.export) return false;
  const claimed = person.teams.map((id) => ({ id, name: '', role: 'member' as const }));
  const teams = await access.teamsOf(readerFor(env), person.id, claimed, teamId);
  for (const t of teams) {
    if (t.own) person.own = t.id;
    else if (!person.teams.includes(t.id)) person.teams.push(t.id);
  }
  person.teams = person.teams.filter((id) => id !== person.own);
  return teamId === person.own || person.teams.includes(teamId);
}

// The same for several teams at once (one call at most).
export async function inTeamsNow(
  env: Env,
  person: Person,
  teamIds: readonly string[],
): Promise<boolean> {
  for (const id of teamIds) if (!(await inTeamNow(env, person, id))) return false;
  return true;
}

// Whether the person reaches a folder: their own, or a team's they are in. A team the token's claim does not hold
// yet (joined since it was minted, or entered as its organisation's admin) is asked of accounts, as every other
// team route does (one-explorer-contracts.md "Teams").
export async function reachesFolder(
  env: Env,
  person: Person,
  row: { scope: string; owner_id: string; team_id: string | null },
): Promise<boolean> {
  if (scopesOf(person).includes(row.scope)) return true;
  const space = spaceIdOf(row);
  return space !== null && space !== ownSpaceOf(person) && spaceScopes(space).includes(row.scope)
    ? inTeamNow(env, person, space)
    : false;
}
