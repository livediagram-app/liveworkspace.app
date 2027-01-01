// The account API's door for the index (account-api.ts).

import { matchesServiceKey, serviceKeys } from '@liveworkspace/api-kit/service-keys';
import { emailDomainOf } from '@liveworkspace/index-client';
import { verifiedEmails } from '../account-apps.ts';
import {
  communityOrganisations,
  communitySpaces,
  MAX_COMMUNITY_SPACES,
} from '../community-publishing.ts';
import { deletedTeams, MAX_DELETED_TEAM_IDS, whoDeleted } from '../deleted-team-work.ts';
import type { Env } from '../env.ts';
import { USER_ID } from '../ids.ts';
import { MAX_PROFILE_IDS, readProfiles } from '../profiles.ts';
import { teamsClaim } from '../teams.ts';
import { readDefaultSpace } from '../teams/default-space.ts';
import { endingsDone } from '../teams/ending.ts';
import { makeOwnSpaces, reservedFor } from '../teams/own-space.ts';
import { listMyOrganisations } from '../organisations/reads.ts';
import { isOrganisationId } from '../organisations/shared.ts';
import { error, json, readBody } from './http.ts';

// --- The index, with the key it shares with accounts (INDEX_MERGE_KEY) ---

// POST /api/account/index/teams {userId}: the teams an account is in now, for the index when a request names a
// team its access token does not claim yet (a team made or joined since the token was minted).
export async function handleIndexTeams(request: Request, env: Env): Promise<Response> {
  const refused = await refuseIndexCall(request, env);
  if (refused) return refused;
  const { userId } = await readBody(request);
  if (typeof userId !== 'string' || !USER_ID.test(userId)) return error(400, 'invalid_user');
  // With the teams they entered as an organisation's admin (organisations.md), and the organisations they run, so
  // the index lets them read an organisation's audit log.
  const [teams, organisations] = await Promise.all([
    teamsClaim(env.AUTH_DB, userId, { entered: true }),
    listMyOrganisations(env.AUTH_DB, userId),
  ]);
  return json({ teams, organisations });
}

// POST /api/account/index/people {ids, atDomains?}: accounts' display names now, for the team audit log's read
// (liveworkspace/docs/specs/004-index/team-audit-log.md "Who reads it"), up to MAX_PROFILE_IDS a call. A member who
// has left still has an account, so is still named; an id not found (a closed account's `deleted`) is left out.
export async function handleIndexPeople(request: Request, env: Env): Promise<Response> {
  const refused = await refuseIndexCall(request, env);
  if (refused) return refused;
  const { ids, atDomains } = await readBody(request);
  if (!Array.isArray(ids) || ids.length > MAX_PROFILE_IDS) return error(400, 'too_many_ids');
  const accounts = ids.filter((v): v is string => typeof v === 'string' && USER_ID.test(v));
  const profiles = await readProfiles(env.AUTH_DB, accounts);
  if (!Array.isArray(atDomains))
    return json({ people: profiles.map((p) => ({ id: p.id, name: p.name })) });
  // Whether each one's verified address is at one of these domains (Request Access: would the item's sign-in rule let
  // them in): a yes or no, never the address.
  const emails = await verifiedEmails(env.AUTH_DB, accounts);
  return json({
    people: profiles.map((p) => ({
      id: p.id,
      name: p.name,
      atDomain: atDomains.includes(emailDomainOf(emails[p.id])),
    })),
  });
}

// POST /api/account/index/organisation-teams {teamId}: every live team of the organisation the team belongs to (the
// team itself among them), for a course asked of The Organisation (liveworkspace/docs/specs/004-index/
// one-explorer-contracts.md "What an item pushes", `PUT /app/items/:id/courses`): the index keeps the teams and
// matches each reader's own. A team it does not know (or one deleted) is in no organisation: `{teams: []}`. With
// {organisationId} instead, that organisation's live teams, for when a team has joined or left it.
export async function handleIndexOrganisationTeams(request: Request, env: Env): Promise<Response> {
  const refused = await refuseIndexCall(request, env);
  if (refused) return refused;
  const { teamId, organisationId } = await readBody(request);
  const byTeam = organisationId === undefined;
  const of = byTeam ? teamId : organisationId;
  if (typeof of !== 'string' || of.length === 0 || of.length > 128)
    return error(400, 'invalid_team');
  const { results } = await env.AUTH_DB.prepare(
    `SELECT t.id FROM team t
     WHERE t.deletedAt IS NULL AND t.organisationId = ${
       byTeam ? '(SELECT organisationId FROM team WHERE id = ? AND deletedAt IS NULL)' : '?'
     }
     ORDER BY t.id`,
  )
    .bind(of)
    .all<{ id: string }>();
  return json({ teams: results.map((r) => r.id) });
}

// POST /api/account/index/teams-deleted {ids}: those of `ids` whose team is deleted, each with what is known of who
// deleted it (deleted-team-work.ts), so the index hands their work back (liveworkspace/docs/specs/004-index/
// one-explorer-contracts.md "A deleted team"). A live team, and an id that is no team, are left out.
export async function handleIndexTeamsDeleted(request: Request, env: Env): Promise<Response> {
  const refused = await refuseIndexCall(request, env);
  if (refused) return refused;
  const { ids } = await readBody(request);
  if (!Array.isArray(ids) || ids.length > MAX_DELETED_TEAM_IDS) return error(400, 'too_many_ids');
  const asked = ids.filter((v): v is string => typeof v === 'string' && v.length > 0);
  const deleted = await deletedTeams(env.AUTH_DB, asked);
  // Something is held under an id kept for somebody's own space, which has not been made yet: made now, so they have it.
  const theirs = await reservedFor(env.AUTH_DB, asked);
  if (theirs.length > 0) await makeOwnSpaces(env.AUTH_DB, theirs);
  return json({ deleted: await whoDeleted(env.AUTH_DB, deleted) });
}

// POST /api/account/index/new-file-space {userId}: where a new file of theirs goes when nothing says where, now
// (ending-a-space.md "The default space"): `spaceId` null for their own, `ask` when they are out of the one they had, and
// `own` which their own is, null while they have none.
export async function handleIndexNewFileSpace(request: Request, env: Env): Promise<Response> {
  const refused = await refuseIndexCall(request, env);
  if (refused) return refused;
  const { userId } = await readBody(request);
  if (typeof userId !== 'string' || !USER_ID.test(userId)) return error(400, 'invalid_user');
  const { id, ask, own } = await readDefaultSpace(env.AUTH_DB, userId);
  return json({ spaceId: id, ask, own });
}

// POST /api/account/index/own-spaces {ids}: files are due to these people, so each has a space of their own, made now for
// one with none (ending-a-space.md "Where the files go"). Answers whose is where, for those converted.
export async function handleIndexOwnSpaces(request: Request, env: Env): Promise<Response> {
  const refused = await refuseIndexCall(request, env);
  if (refused) return refused;
  const { ids } = await readBody(request);
  if (!Array.isArray(ids) || ids.length > MAX_PROFILE_IDS) return error(400, 'too_many_ids');
  const people = ids.filter((v): v is string => typeof v === 'string' && USER_ID.test(v));
  return json({ people: await makeOwnSpaces(env.AUTH_DB, people) });
}

// POST /api/account/index/spaces-ended {ids}: nothing of these deleted spaces is left for the index to do, so what was
// chosen for them is over and is never acted on again (teams/ending.ts). However it came to finish: right after the
// deletion, or from its cron.
export async function handleIndexSpacesEnded(request: Request, env: Env): Promise<Response> {
  const refused = await refuseIndexCall(request, env);
  if (refused) return refused;
  const { ids } = await readBody(request);
  if (!Array.isArray(ids) || ids.length > MAX_DELETED_TEAM_IDS) return error(400, 'too_many_ids');
  await endingsDone(
    env.AUTH_DB,
    ids.filter((v): v is string => typeof v === 'string'),
  );
  return json({ ok: true });
}

// The most members a space's read names per team: a course's progress counts at most this many there.
export const SPACE_MEMBERS_MAX = 2000;

// POST /api/account/index/space-members {userId, teamId | organisationId}: who is in a space now, for a team's or an
// organisation's Courses tab (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Courses in a space").
// `{admin, teams: [{id, name, members}]}`: a team's one team, or every live team of an organisation; `admin` whether the
// person runs it (a team's admin role, or its organisation's admin; an organisation's admin). 404 when they are not in
// it now (an organisation: in none of its teams and not its admin). Ids only, no names or addresses.
export async function handleIndexSpaceMembers(request: Request, env: Env): Promise<Response> {
  const refused = await refuseIndexCall(request, env);
  if (refused) return refused;
  const { userId, teamId, organisationId } = await readBody(request);
  if (typeof userId !== 'string' || !USER_ID.test(userId)) return error(400, 'invalid_user');
  const db = env.AUTH_DB;
  let teams: { id: string; name: string }[];
  let admin: boolean;
  if (typeof teamId === 'string' && teamId.length > 0 && teamId.length <= 128) {
    const row = await db
      .prepare(
        `SELECT t.id, t.name,
           (SELECT m.role FROM team_member m WHERE m.teamId = t.id AND m.userId = ?2 AND m.status = 'joined') AS role,
           EXISTS (SELECT 1 FROM organisation_admin a WHERE a.organisationId = t.organisationId AND a.userId = ?2)
             AS runs
         FROM team t WHERE t.id = ?1 AND t.deletedAt IS NULL`,
      )
      .bind(teamId, userId)
      .first<{ id: string; name: string; role: string | null; runs: number }>();
    if (!row || (row.role === null && row.runs !== 1)) return error(404, 'not_found');
    teams = [{ id: row.id, name: row.name }];
    admin = row.role === 'admin' || row.runs === 1;
  } else if (isOrganisationId(organisationId)) {
    const [teamRows, runs, inOne] = await Promise.all([
      db
        .prepare(
          `SELECT t.id, t.name FROM team t JOIN organisation o ON o.id = t.organisationId AND o.deletedAt IS NULL
           WHERE t.organisationId = ? AND t.deletedAt IS NULL ORDER BY t.name LIMIT 200`,
        )
        .bind(organisationId)
        .all<{ id: string; name: string }>(),
      db
        .prepare('SELECT 1 AS y FROM organisation_admin WHERE organisationId = ? AND userId = ?')
        .bind(organisationId, userId)
        .first<{ y: number }>(),
      db
        .prepare(
          `SELECT 1 AS y FROM team_member m JOIN team t ON t.id = m.teamId
           WHERE t.organisationId = ? AND t.deletedAt IS NULL AND m.userId = ? AND m.status = 'joined' LIMIT 1`,
        )
        .bind(organisationId, userId)
        .first<{ y: number }>(),
    ]);
    if (!runs && !inOne) return error(404, 'not_found');
    teams = teamRows.results ?? [];
    admin = !!runs;
  } else return error(400, 'invalid_space');
  const members = await Promise.all(
    teams.map((t) =>
      db
        .prepare(
          `SELECT userId FROM team_member WHERE teamId = ? AND status = 'joined' ORDER BY userId LIMIT ${SPACE_MEMBERS_MAX}`,
        )
        .bind(t.id)
        .all<{ userId: string }>()
        .then((r) => (r.results ?? []).map((m) => m.userId)),
    ),
  );
  return json({ admin, teams: teams.map((t, i) => ({ ...t, members: members[i] })) });
}

// POST /api/account/index/community-spaces {teamIds, userId?}: up to MAX_COMMUNITY_SPACES teams' (and shared My Works')
// organisation and whether it has Community publishing off, and, for `userId`, whether they are in each now and run it
// (liveworkspace/docs/specs/007-community/community.md "Who may publish, edit and remove"). A team that is not there is
// left out.
export async function handleIndexCommunitySpaces(request: Request, env: Env): Promise<Response> {
  const refused = await refuseIndexCall(request, env);
  if (refused) return refused;
  const { teamIds, userId } = await readBody(request);
  if (!isIdList(teamIds)) return error(400, 'team_ids_required');
  if (userId !== undefined && (typeof userId !== 'string' || !USER_ID.test(userId)))
    return error(400, 'invalid_user');
  return json({ spaces: await communitySpaces(env.AUTH_DB, teamIds, userId ?? null) });
}

// POST /api/account/community/organisations {organisations}: whether each has Community publishing off, for the
// Community service (organisations.md "Community publishing"). Open to any caller: it takes ids nobody can guess and
// answers a yes or no.
export async function handleCommunityOrganisations(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return error(404, 'not_found');
  const { organisations } = await readBody(request);
  if (!isIdList(organisations)) return error(400, 'organisations_required');
  return json({ organisations: await communityOrganisations(env.AUTH_DB, organisations) });
}

const isIdList = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.length <= MAX_COMMUNITY_SPACES &&
  value.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 128);

// The index's doors: a POST with the key it shares with accounts, or a refusal.
async function refuseIndexCall(request: Request, env: Env): Promise<Response | null> {
  const sent = request.headers.get('Authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (request.method !== 'POST') return error(404, 'not_found');
  if (!(await matchesServiceKey(sent, serviceKeys(env, 'INDEX_MERGE_KEY'))))
    return error(401, 'unauthorized');
  return null;
}
