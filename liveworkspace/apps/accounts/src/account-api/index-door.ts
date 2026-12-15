// The account API's door for the index (account-api.ts).

import { matchesServiceKey, serviceKeys } from '@liveworkspace/api-kit/service-keys';
import type { Env } from '../env.ts';
import { USER_ID } from '../ids.ts';
import { MAX_PROFILE_IDS, readProfiles } from '../profiles.ts';
import { teamsClaim } from '../teams.ts';
import { listMyOrganisations } from '../organisations/reads.ts';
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

// POST /api/account/index/people {ids}: accounts' display names now, for the team audit log's read
// (liveworkspace/docs/specs/004-index/team-audit-log.md "Who reads it"), up to MAX_PROFILE_IDS a call. A member who
// has left still has an account, so is still named; an id not found (a closed account's `deleted`) is left out.
export async function handleIndexPeople(request: Request, env: Env): Promise<Response> {
  const refused = await refuseIndexCall(request, env);
  if (refused) return refused;
  const { ids } = await readBody(request);
  if (!Array.isArray(ids) || ids.length > MAX_PROFILE_IDS) return error(400, 'too_many_ids');
  const accounts = ids.filter((v): v is string => typeof v === 'string' && USER_ID.test(v));
  const profiles = await readProfiles(env.AUTH_DB, accounts);
  return json({ people: profiles.map((p) => ({ id: p.id, name: p.name })) });
}

// POST /api/account/index/organisation-teams {teamId}: every live team of the organisation the team belongs to (the
// team itself among them), for a course asked of The Organisation (liveworkspace/docs/specs/004-index/
// one-explorer-contracts.md "What an item pushes", `PUT /app/items/:id/courses`): the index keeps the teams and
// matches each reader's own. A team it does not know (or one deleted) is in no organisation: `{teams: []}`.
export async function handleIndexOrganisationTeams(request: Request, env: Env): Promise<Response> {
  const refused = await refuseIndexCall(request, env);
  if (refused) return refused;
  const { teamId } = await readBody(request);
  if (typeof teamId !== 'string' || teamId.length === 0 || teamId.length > 128)
    return error(400, 'invalid_team');
  const { results } = await env.AUTH_DB.prepare(
    `SELECT t.id FROM team t
     WHERE t.deletedAt IS NULL AND t.organisationId = (
       SELECT organisationId FROM team WHERE id = ? AND deletedAt IS NULL)
     ORDER BY t.id`,
  )
    .bind(teamId)
    .all<{ id: string }>();
  return json({ teams: results.map((r) => r.id) });
}

// The index's doors: a POST with the key it shares with accounts, or a refusal.
async function refuseIndexCall(request: Request, env: Env): Promise<Response | null> {
  const sent = request.headers.get('Authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (request.method !== 'POST') return error(404, 'not_found');
  if (!(await matchesServiceKey(sent, serviceKeys(env, 'INDEX_MERGE_KEY'))))
    return error(401, 'unauthorized');
  return null;
}
