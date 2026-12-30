// Who is in and who runs a team, and what people are called, as accounts says now (`POST /api/account/index/teams`
// and `/people`, with the key the two share). A team document's webhook asks whether its creator is still one of the
// team's people (liveworkspace/docs/specs/004-index/webhooks.md "Security"); the team audit log asks who runs the
// team and names its people (team-audit-log.md "Who reads it"). A token's `teams` claim can be an hour old, so it is
// never trusted for this.

import {
  accountsFetch,
  deadlineSignal,
  readTeamsClaim,
  type TeamClaim,
} from '@liveworkspace/auth-client';
import { accountsUrl, type Env } from './env';

/** Teams of a person's now (those they run, or every one they are in), or null when accounts can't say (unreachable,
 *  no key). */
export type AdminTeams = (personId: string) => Promise<ReadonlySet<string> | null>;
export type PersonTeams = AdminTeams;

// Reads on a page's path (the audit log, a webhook's check), each with an answer when accounts can't say: 3 s.
export const TIMEOUT_MS = 3_000;

type TeamsNow = { teams: TeamClaim[]; runs: string[] };

// The person's teams as accounts answers now (with those they entered as an organisation's admin), and the
// organisations they run; none for an id it refuses, null when it can't say.
async function teamsNow(env: Env, personId: string): Promise<TeamsNow | null> {
  const key = env.MERGE_KEY?.trim();
  if (!key) return null;
  try {
    // Over the ACCOUNTS binding (a fetch to accounts' public route can stall), the public route without one.
    const res = await accountsFetch(env.ACCOUNTS)(`${accountsUrl(env)}/api/account/index/teams`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: personId }),
      signal: deadlineSignal(TIMEOUT_MS),
    });
    // An id accounts refuses (a closed account's `deleted`) is in nothing and runs nothing.
    if (res.status === 400) return { teams: [], runs: [] };
    if (!res.ok) return null;
    const body = (await res.json()) as { teams?: unknown; organisations?: unknown };
    const organisations = Array.isArray(body.organisations) ? body.organisations : [];
    return {
      teams: readTeamsClaim(body.teams) ?? [],
      runs: organisations.flatMap((o: { id?: unknown; role?: unknown }) =>
        typeof o?.id === 'string' && o.role === 'admin' ? [o.id] : [],
      ),
    };
  } catch {
    return null;
  }
}

export function accountsAdminTeams(env: Env): AdminTeams {
  return async (personId) => {
    const now = await teamsNow(env, personId);
    // The teams they run, and the organisations: an organisation's log is under its id (team-audit-log.md).
    return (
      now && new Set([...now.teams.filter((t) => t.role === 'admin').map((t) => t.id), ...now.runs])
    );
  };
}

/** How a person stands in one team now: an admin of it (or of its organisation), a member, or neither; null when accounts
 *  can't say. */
export type TeamStanding = (
  personId: string,
  teamId: string,
) => Promise<'admin' | 'member' | 'none' | null>;

export function accountsTeamStanding(env: Env): TeamStanding {
  return async (personId, teamId) => {
    const now = await teamsNow(env, personId);
    if (!now) return null;
    const team = now.teams.find((t) => t.id === teamId);
    if (!team) return 'none';
    return team.role === 'admin' ? 'admin' : 'member';
  };
}

/** People's display names now, by id (a closed account's, or one accounts doesn't know, absent), or null when
 *  accounts can't say. */
export type PeopleNames = (ids: readonly string[]) => Promise<ReadonlyMap<string, string> | null>;

// Accounts names at most this many a call (its MAX_PROFILE_IDS), and the index makes at most this many at once.
export const NAMES_PER_CALL = 100;
const NAMES_CALLS_AT_ONCE = 4;

type AccountRow = { id: string; name: string | null };

// One call's accounts, a nameless one included: `POST /api/account/index/people`, the shared key. Null when it can't
// say, undefined for an answer that lists nobody at all, which tells nothing of whether an account is there.
async function peopleNow(
  env: Env,
  key: string,
  ids: string[],
): Promise<AccountRow[] | null | undefined> {
  try {
    const res = await accountsFetch(env.ACCOUNTS)(`${accountsUrl(env)}/api/account/index/people`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
      signal: deadlineSignal(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const { people } = (await res.json()) as { people?: { id?: unknown; name?: unknown }[] };
    if (!Array.isArray(people)) return undefined;
    return people.flatMap((p) =>
      typeof p.id === 'string'
        ? [{ id: p.id, name: typeof p.name === 'string' ? p.name : null }]
        : [],
    );
  } catch {
    return null;
  }
}

export function accountsPeopleNames(env: Env): PeopleNames {
  return async (ids) => {
    const key = env.MERGE_KEY?.trim();
    if (!key) return null;
    const unique = [...new Set(ids)];
    const chunks: string[][] = [];
    for (let i = 0; i < unique.length; i += NAMES_PER_CALL) {
      chunks.push(unique.slice(i, i + NAMES_PER_CALL));
    }
    const names = new Map<string, string>();
    for (let i = 0; i < chunks.length; i += NAMES_CALLS_AT_ONCE) {
      const answers = await Promise.all(
        chunks.slice(i, i + NAMES_CALLS_AT_ONCE).map((chunk) => peopleNow(env, key, chunk)),
      );
      for (const answer of answers) {
        if (answer === null) return null;
        for (const { id, name } of answer ?? []) if (name !== null) names.set(id, name);
      }
    }
    return names;
  };
}

/** An account as accounts knows it now, with its display name (null when it has none); `none` once it is closed (or never
 *  was); null when accounts can't say. */
export type AccountNow = (personId: string) => Promise<{ name: string | null } | 'none' | null>;

export function accountsAccount(env: Env): AccountNow {
  return async (personId) => {
    const key = env.MERGE_KEY?.trim();
    const people = key ? await peopleNow(env, key, [personId]) : null;
    if (!people) return null;
    const found = people.find((p) => p.id === personId);
    return found ? { name: found.name } : 'none';
  };
}

/** Whether a person's verified address is at one of these domains, as accounts says now: a yes or no, never the address.
 *  Null when accounts can't say. */
export async function accountsAtDomain(
  env: Env,
  personId: string,
  domains: readonly string[],
): Promise<boolean | null> {
  const key = env.MERGE_KEY?.trim();
  if (!key) return null;
  try {
    const res = await accountsFetch(env.ACCOUNTS)(`${accountsUrl(env)}/api/account/index/people`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [personId], atDomains: domains }),
      signal: deadlineSignal(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const { people } = (await res.json()) as { people?: { id?: unknown; atDomain?: unknown }[] };
    const at = people?.find((p) => p.id === personId)?.atDomain;
    return typeof at === 'boolean' ? at : null;
  } catch {
    return null;
  }
}

export function accountsPersonTeams(env: Env): PersonTeams {
  return async (personId) => {
    const now = await teamsNow(env, personId);
    return now && new Set(now.teams.map((t) => t.id));
  };
}

/** Every live team of an organisation, named by its id or by one of its teams ([] for a team in none), or null when
 *  accounts can't say: what a course asked of The Organisation reaches (courses.ts, organisation-courses.ts). */
export type OrganisationTeams = (
  of: { teamId: string } | { organisationId: string },
) => Promise<string[] | null>;

export function accountsOrganisationTeams(env: Env): OrganisationTeams {
  return async (of) => {
    const key = env.MERGE_KEY?.trim();
    if (!key) return null;
    try {
      const res = await accountsFetch(env.ACCOUNTS)(
        `${accountsUrl(env)}/api/account/index/organisation-teams`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(of),
          signal: deadlineSignal(TIMEOUT_MS),
        },
      );
      if (!res.ok) return null;
      const { teams } = (await res.json()) as { teams?: unknown };
      return Array.isArray(teams) ? teams.filter((t): t is string => typeof t === 'string') : null;
    } catch {
      return null;
    }
  };
}

/** Who is in a team, or in every team of an organisation, now, and whether the person runs it: what a space's Courses
 *  tab counts (space-courses.ts). `'not_found'` when they are not in it now; null when accounts can't say. */
export type SpaceMembers = (
  personId: string,
  space: { team: string } | { organisation: string },
) => Promise<
  { admin: boolean; teams: { id: string; name: string; members: string[] }[] } | 'not_found' | null
>;

export function accountsSpaceMembers(env: Env): SpaceMembers {
  return async (personId, space) => {
    const key = env.MERGE_KEY?.trim();
    if (!key) return null;
    try {
      const res = await accountsFetch(env.ACCOUNTS)(
        `${accountsUrl(env)}/api/account/index/space-members`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: personId,
            ...('team' in space ? { teamId: space.team } : { organisationId: space.organisation }),
          }),
          signal: deadlineSignal(TIMEOUT_MS),
        },
      );
      if (res.status === 404 || res.status === 400) return 'not_found';
      if (!res.ok) return null;
      const body = (await res.json()) as { admin?: unknown; teams?: unknown };
      if (!Array.isArray(body.teams)) return null;
      const teams = body.teams.flatMap((t: { id?: unknown; name?: unknown; members?: unknown }) =>
        typeof t?.id === 'string' && typeof t.name === 'string' && Array.isArray(t.members)
          ? [
              {
                id: t.id,
                name: t.name,
                members: t.members.filter((m): m is string => typeof m === 'string'),
              },
            ]
          : [],
      );
      return { admin: body.admin === true, teams };
    } catch {
      return null;
    }
  };
}
