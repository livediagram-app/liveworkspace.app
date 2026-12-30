// A team's mirror through the browser routes (liveworkspace/docs/specs/005-drive/drive.md "A team's mirror", "The
// service's routes for a team"). Every call is a team admin's: who runs the team is accounts' answer now, through the
// index, never a token's claim; a member is `403 not_team_admin`, and when accounts can't say, `503 team_unavailable`
// and nothing changes. Each answers from the team's own object (`team:<teamId>`), never the reader's. The same call
// says whether the team's tier has the mirror (drive.md "Pro"): a connect on Free is `403 team_needs_pro`,
// before anyone leaves for Google, and every answer carries it, so the card shows the upgrade or the plan's pause.

import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import {
  readTeamFolderName,
  type DriveStateAnswer,
  type DriveTeamConnectionAnswer,
} from '@liveworkspace/drive';
import { signDriveState, type DriveState } from '@liveworkspace/drive/server';
import { consentUrl, redirectUriOf, safeReturnTo } from './consent';
import { setting, type Env } from './env';
import { fail, json, noContent, readObject } from './http';
import { driveLog } from './log';
import { teamKey } from './mirror/team';
import type { RouteDeps } from './routes';

// A team's id as accounts makes them: letters, digits, `_` and `-`, never a `:`. Never a shared My Work's (`my_…`): that
// is its owner's own to mirror, not a space its admins may send to their Google Drive.
const TEAM_ID = /^[A-Za-z0-9_-]{1,64}$/;

export const isTeamId = (value: unknown): value is string =>
  typeof value === 'string' && TEAM_ID.test(value) && myWorkOwner(value) === null;

function logTeam(route: string, outcome: string, person: string): void {
  driveLog(`route ${route}`, { outcome, person, team: true });
}

/** The admin's name now when `person` runs `teamId`, and whether the team's tier has the mirror (null: unknown), else
 *  the refusal to answer. */
async function asAdmin(
  deps: RouteDeps,
  teamId: string,
  person: string,
  route: string,
): Promise<{ name: string; included: boolean | null } | Response> {
  const access = await deps.index.teamAccess(teamId, person);
  if (access.admin === null) {
    logTeam(route, 'team_unavailable', person);
    return fail('team_unavailable');
  }
  if (!access.admin) {
    logTeam(route, 'not_team_admin', person);
    return fail('not_team_admin');
  }
  return { name: access.name ?? '', included: access.included };
}

/** A connect's tier check: refused on Free, and while the tier can't be learnt (tried again), never sent to Google. */
function connectRefusal(
  admin: { included: boolean | null },
  route: string,
  person: string,
): Response | null {
  if (admin.included === true) return null;
  const refusal = admin.included === false ? 'team_needs_pro' : 'team_unavailable';
  logTeam(route, refusal, person);
  return fail(refusal);
}

type TeamCtx = { request: Request; env: Env; deps: RouteDeps; person: string };

/** GET, PATCH and DELETE /api/drive/team-connection: the team's one connection, its folder renamed, or disconnected. */
export async function teamConnection({ request, deps, person }: TeamCtx): Promise<Response> {
  const url = new URL(request.url);
  const body = request.method === 'PATCH' ? await readObject(request) : null;
  const teamId = request.method === 'PATCH' ? body?.teamId : url.searchParams.get('team');
  if (!isTeamId(teamId)) return fail('invalid_request');
  const folderName = request.method === 'PATCH' ? readTeamFolderName(body?.folderName) : null;
  if (request.method === 'PATCH' && !folderName) return fail('invalid_request');
  const admin = await asAdmin(deps, teamId, person, 'team-connection');
  if (admin instanceof Response) return admin;
  const key = teamKey(teamId);
  const mirror = deps.mirrors(key);
  if (request.method === 'DELETE') {
    const had = await mirror.disconnectTeam(key, person);
    logTeam('team-disconnect', had ? 'done' : 'none', person);
    return noContent();
  }
  if (request.method === 'PATCH') {
    // A rename writes to Drive: it waits for Pro, as every other write does.
    if (admin.included === false) {
      logTeam('team-rename', 'team_needs_pro', person);
      return fail('team_needs_pro');
    }
    const outcome = await mirror.renameTeamFolder(key, person, folderName!);
    logTeam('team-rename', outcome, person);
    if (outcome !== 'ok') return fail(outcome);
  }
  const answer: DriveTeamConnectionAnswer = await mirror.teamSummary(key, person, admin.included);
  return json(answer);
}

/** POST /api/drive/state with `teamId`: a consent state for the team, an admin's only, refused up front while another
 *  admin's connection is there so they never leave for Google. */
export async function teamState(
  { env, deps, person }: TeamCtx,
  body: Record<string, unknown>,
): Promise<Response> {
  const teamId = body.teamId;
  const folder = readTeamFolderName(body.folderName);
  if (!isTeamId(teamId) || !folder) return fail('invalid_request');
  const admin = await asAdmin(deps, teamId, person, 'state');
  if (admin instanceof Response) return admin;
  const refused = connectRefusal(admin, 'state', person);
  if (refused) return refused;
  const key = teamKey(teamId);
  if (await deps.mirrors(key).teamTakenBy(key, person)) {
    logTeam('state', 'team_already_connected', person);
    return fail('team_already_connected');
  }
  const redirectUri = redirectUriOf(env);
  const returnTo = safeReturnTo(env, body.returnTo);
  const state = await signDriveState(
    env.DRIVE_TOKEN_KEY!,
    { sub: person, redirectUri, returnTo, team: { id: teamId, folder } },
    deps.now(),
  );
  const answer: DriveStateAnswer = {
    state,
    redirectUri,
    authUrl: consentUrl(setting(env.GOOGLE_CLIENT_ID)!, redirectUri, state),
  };
  logTeam('state', 'ok', person);
  return json(answer);
}

/** POST /api/drive/connect for a state naming a team: the admin checked again (they may have stepped down since),
 *  then the team's object, which refuses a second admin's connection. */
export async function teamConnect(
  { deps, person }: TeamCtx,
  code: string,
  state: DriveState & { team: { id: string; folder: string } },
): Promise<Response> {
  const teamId = state.team.id;
  const admin = await asAdmin(deps, teamId, person, 'connect');
  if (admin instanceof Response) return admin;
  // The tier again: the team may have dropped to Free while the admin was at Google.
  const refused = connectRefusal(admin, 'connect', person);
  if (refused) return refused;
  const key = teamKey(teamId);
  const result = await deps
    .mirrors(key)
    .connectTeam(key, { id: person, name: admin.name }, code, state.redirectUri, state.team.folder);
  logTeam('connect', result.outcome, person);
  if (result.outcome === 'google_failed') return fail('google_failed');
  if (result.outcome === 'team_already_connected') return fail('team_already_connected');
  // A team's connect never waits on a switch.
  const outcome = result.outcome === 'no_refresh_token' ? 'no_refresh_token' : 'connected';
  return json({ outcome, returnTo: state.returnTo });
}

/** POST /api/drive/check with `teamId`: a pass now for the team (its card opened), at most every 30 s. */
export async function teamCheck({ deps, person }: TeamCtx, teamId: unknown): Promise<Response> {
  if (!isTeamId(teamId)) return fail('invalid_request');
  const admin = await asAdmin(deps, teamId, person, 'check');
  if (admin instanceof Response) return admin;
  const key = teamKey(teamId);
  const mirror = deps.mirrors(key);
  // On Free too: the pass's own gate keeps a paused mirror paused, and resumes one whose team upgraded at once.
  const answer = await mirror.check(key);
  if ('refused' in answer) return fail(answer.refused);
  return json(await mirror.teamSummary(key, person, admin.included));
}
