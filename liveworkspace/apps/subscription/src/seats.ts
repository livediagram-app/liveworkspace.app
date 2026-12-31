// A space's seats (subscription.md "Tiers and limits"): its joined members, as accounts keeps them. This Worker asks
// accounts with an OAuth client's credentials, as an app's Worker does (`POST /api/account/internal/teams/members`,
// and `teams/member-counts` for several teams at once), and remembers each answer briefly in the isolate. Without
// credentials, or when accounts can't answer, the count is unknown and the caller falls back to what the
// subscription last held.

import {
  MAX_MEMBER_COUNT_TEAMS,
  readAccountTeams,
  readProfiles,
  readTeamMemberCounts,
  readTeamPeople,
} from '@liveworkspace/auth-client';
import type { TeamClaim } from '@liveworkspace/auth-client';
import { accountCredentials } from '@liveworkspace/auth-client/api-tokens';
import { MEMBERS_CACHE_MAX, MEMBERS_FRESH_MS, SERVICE_CALL_TIMEOUT_MS } from './config';
import { accountsUrl, type Env } from './env';

const remembered = new Map<string, { members: number; at: number }>();

function remember(key: string, members: number, now: number): void {
  remembered.delete(key);
  remembered.set(key, { members, at: now });
  while (remembered.size > MEMBERS_CACHE_MAX) {
    const oldest = remembered.keys().next();
    if (oldest.done) break;
    remembered.delete(oldest.value);
  }
}

/** Whether this Worker can ask accounts for a team's members at all. */
export function canCountMembers(env: Env): boolean {
  return Boolean(env.ACCOUNTS_CLIENT_ID && env.ACCOUNTS_CLIENT_SECRET);
}

/** The answer already in hand for a team, or undefined when it must be asked for. */
export function membersRemembered(env: Env, teamId: string, now: number): number | undefined {
  const held = remembered.get(`${accountsUrl(env)} ${teamId}`);
  return held && now - held.at < MEMBERS_FRESH_MS ? held.members : undefined;
}

/** One space's joined members, or null when that can't be known (no credentials, no such space, accounts out of
 *  reach). A My Work nobody was added to has 1. Never throws. */
export async function spaceMembers(
  env: Env,
  spaceId: string,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<number | null> {
  return (await teamsMembers(env, [spaceId], now, fetcher)).get(spaceId) ?? null;
}

/**
 * Several teams' joined members, for `/me` and the sweep: what is remembered, and one call to accounts for every 50 of
 * the rest (`teams/member-counts`; `/me` never has more), each answer remembered briefly. A team accounts did not answer for (no
 * credentials, out of reach, deleted) is absent, for the caller to fall back. Never throws.
 */
export async function teamsMembers(
  env: Env,
  teamIds: readonly string[],
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<Map<string, number>> {
  const members = new Map<string, number>();
  const unknown: string[] = [];
  for (const id of new Set(teamIds)) {
    const known = membersRemembered(env, id, now);
    if (known !== undefined) members.set(id, known);
    else unknown.push(id);
  }
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials) return members;
  for (let at = 0; at < unknown.length; at += MAX_MEMBER_COUNT_TEAMS) {
    const asked = unknown.slice(at, at + MAX_MEMBER_COUNT_TEAMS);
    try {
      const counts = await readTeamMemberCounts(credentials, asked, withTimeout(fetcher));
      for (const id of asked) {
        const count = counts[id];
        if (count === undefined) continue;
        remember(`${accountsUrl(env)} ${id}`, count, now);
        members.set(id, count);
      }
    } catch (error) {
      console.warn('[subscription] team member counts failed', { error: String(error) });
    }
  }
  return members;
}

/** What an account is to a team at this moment, as accounts has it: a joined member (with the role and the name
 *  accounts shows for them), not one, or that accounts could not say. */
type MemberNow = { role: 'admin' | 'member'; name: string | null } | 'not_member' | 'unknown';

/**
 * Whether `userId` is a joined member of the team NOW. A token's `teams` claim is up to fifteen minutes old, so
 * what acts for a team asks accounts each time and never remembers the answer. `unknown` (no credentials, accounts
 * out of reach) is for the caller to refuse and ask again, never to read as yes. Never throws.
 */
export async function teamMemberNow(
  env: Env,
  teamId: string,
  userId: string,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<MemberNow> {
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials) return 'unknown';
  try {
    const people = await readTeamPeople(credentials, teamId, withTimeout(fetcher));
    if (!people) return 'not_member';
    const joined = people.members.filter((person) => person.status === 'joined');
    remember(`${accountsUrl(env)} ${teamId}`, joined.length, now);
    const found = joined.find((person) => person.userId === userId);
    if (found) return { role: found.role, name: found.name?.trim() || null };
    // Not in it, but its organisation's admin: a team admin there, as accounts' own check has it (organisations.md).
    const entered = await enteredTeamNow(env, teamId, userId, fetcher);
    if (entered === 'unknown') return 'unknown';
    return entered ? { role: 'admin', name: null } : 'not_member';
  } catch (error) {
    console.warn('[subscription] team member check failed', { error: String(error) });
    return 'unknown';
  }
}

/** The team as accounts names it among `userId`'s own NOW (`teams/of`), with their role in it as accounts' checks have
 *  it: null when it isn't among them, `unknown` when accounts can't say. Never throws. */
async function teamNow(
  env: Env,
  teamId: string,
  userId: string,
  fetcher: typeof fetch,
): Promise<TeamClaim | null | 'unknown'> {
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials) return 'unknown';
  try {
    const teams = await readAccountTeams(credentials, userId, withTimeout(fetcher));
    return teams.find((team) => team.id === teamId) ?? null;
  } catch (error) {
    console.warn('[subscription] team standing check failed', { error: String(error) });
    return 'unknown';
  }
}

/**
 * The team as `userId` reaches it NOW by running its organisation (accounts' `teams/of`, `via: 'organisation'`), null
 * when they don't, `unknown` when accounts can't say. A team they are in is not "entered". Never throws.
 */
export async function enteredTeamNow(
  env: Env,
  teamId: string,
  userId: string,
  fetcher: typeof fetch = fetch,
): Promise<TeamClaim | null | 'unknown'> {
  const team = await teamNow(env, teamId, userId, fetcher);
  return team === 'unknown' || team?.via === 'organisation' ? team : null;
}

/** Whether an account runs a team's billing at this moment, as accounts has it, or that accounts could not say. */
type AdminNow = 'admin' | 'not_admin' | 'unknown';

/** Whether `userId` runs the team's billing NOW: what spends a team's money asks each time. Its joined admin, or its
 *  organisation's admin, in the team as a member or not in it at all (organisations.md "Entering a team you are not
 *  in"): the members' list has only the team's own role, so a member is asked about once more. */
export async function teamAdminNow(
  env: Env,
  teamId: string,
  userId: string,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<AdminNow> {
  const standing = await teamMemberNow(env, teamId, userId, now, fetcher);
  if (standing === 'unknown') return 'unknown';
  if (standing === 'not_member') return 'not_admin';
  if (standing.role === 'admin') return 'admin';
  const team = await teamNow(env, teamId, userId, fetcher);
  if (team === 'unknown') return 'unknown';
  return team?.role === 'admin' ? 'admin' : 'not_admin';
}

/**
 * The name accounts shows for an account (its profile's, else the account's own), or null when it has none or
 * accounts cannot say. For a checkout or the portal to name its owner. Never throws.
 */
export async function accountName(
  env: Env,
  userId: string,
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials) return null;
  try {
    const [profile] = await readProfiles(credentials, [userId], withTimeout(fetcher));
    return profile?.name?.trim() || null;
  } catch (error) {
    console.warn('[subscription] account name failed', { error: String(error) });
    return null;
  }
}

/** The names accounts shows for several accounts, by id. One it has none for, or can't say, is absent. Never throws. */
export async function accountNames(
  env: Env,
  ids: readonly string[],
  fetcher: typeof fetch = fetch,
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials || ids.length === 0) return names;
  try {
    for (const profile of await readProfiles(credentials, [...ids], withTimeout(fetcher))) {
      const name = profile.name?.trim();
      if (name) names.set(profile.id, name);
    }
  } catch (error) {
    console.warn('[subscription] account names failed', { error: String(error) });
  }
  return names;
}

/** A fetch that gives up after a moment, so a billing request never hangs on accounts. */
function withTimeout(fetcher: typeof fetch): typeof fetch {
  return (input, init) =>
    fetcher(input, { ...init, signal: AbortSignal.timeout(SERVICE_CALL_TIMEOUT_MS) });
}

/** Forgets every remembered count. For tests. */
export function forgetMembers(): void {
  remembered.clear();
}
