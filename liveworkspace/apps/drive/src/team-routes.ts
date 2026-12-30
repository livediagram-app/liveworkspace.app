// A space's sync through the browser routes (liveworkspace/docs/specs/005-drive/drive.md "Who and what", "The service").
// Who runs the space, and who is in it, is accounts' answer now, through the index, never a token's claim: its admins
// connect, pause, rename, check and disconnect; its members read that there is one and whose Drive it is, and are
// `403 not_team_admin` for the rest; when accounts can't say, `503 team_unavailable` and nothing changes. Each answers
// from the space's own object. The same call says whether the space's tier has the sync (drive.md "Pro"): a connect on
// Free is `403 team_needs_pro`, before anyone leaves for Google, and every answer carries it, so the card shows the
// upgrade or the plan's pause.

import {
  readTeamFolderName,
  type DriveConnectAnswer,
  type DriveStateAnswer,
} from '@liveworkspace/drive';
import { signDriveState, type DriveState } from '@liveworkspace/drive/server';
import { consentUrl, redirectUriOf, safeReturnTo } from './consent';
import { setting, type Env } from './env';
import { fail, json, noContent, readObject } from './http';
import { driveLog } from './log';
import { spaceKey } from './mirror/team';
import type { RouteDeps } from './routes';

// A space's id as accounts makes them: letters, digits, `_` and `-`, never a `:`. A My Work's is `my_<accountId>`.
const SPACE_ID = /^[A-Za-z0-9_-]{1,100}$/;

export const isSpaceId = (value: unknown): value is string =>
  typeof value === 'string' && SPACE_ID.test(value);

function logSpace(route: string, outcome: string, person: string): void {
  driveLog(`route ${route}`, { outcome, person });
}

type Standing = { name: string; included: boolean | null };

/** How `person` stands in the space: its admin, a member of it (only where `members` may read), or the refusal. */
async function standingOf(
  deps: RouteDeps,
  spaceId: string,
  person: string,
  route: string,
  members = false,
): Promise<(Standing & { admin: boolean }) | Response> {
  const access = await deps.index.spaceAccess(spaceId, person);
  const standing = { name: access.name ?? '', included: access.included };
  if (access.admin === null) {
    logSpace(route, 'team_unavailable', person);
    return fail('team_unavailable');
  }
  if (access.admin) return { ...standing, admin: true };
  if (members && access.member) return { ...standing, admin: false };
  logSpace(route, 'not_team_admin', person);
  return fail('not_team_admin');
}

/** A connect's tier check: refused on Free, and while the tier can't be learnt (tried again), never sent to Google. */
function connectRefusal(
  admin: { included: boolean | null },
  route: string,
  person: string,
): Response | null {
  if (admin.included === true) return null;
  const refusal = admin.included === false ? 'team_needs_pro' : 'team_unavailable';
  logSpace(route, refusal, person);
  return fail(refusal);
}

export type SpaceCtx = { request: Request; env: Env; deps: RouteDeps; person: string };

/** GET, PATCH and DELETE /api/drive/team-connection: the space's one connection (a member's view for its members), its
 *  folder renamed, or disconnected. */
export async function spaceConnection({ request, deps, person }: SpaceCtx): Promise<Response> {
  const url = new URL(request.url);
  const body = request.method === 'PATCH' ? await readObject(request) : null;
  const teamId = request.method === 'PATCH' ? body?.teamId : url.searchParams.get('team');
  if (!isSpaceId(teamId)) return fail('invalid_request');
  const folderName = request.method === 'PATCH' ? readTeamFolderName(body?.folderName) : null;
  if (request.method === 'PATCH' && !folderName) return fail('invalid_request');
  const admin = await standingOf(deps, teamId, person, 'team-connection', request.method === 'GET');
  if (admin instanceof Response) return admin;
  const key = spaceKey(teamId);
  const mirror = deps.mirrors(teamId);
  if (!admin.admin) return json(await mirror.memberSummary(key, person, admin.included));
  if (request.method === 'DELETE') {
    const had = await mirror.disconnect(key, person);
    logSpace('disconnect', had ? 'done' : 'none', person);
    return noContent();
  }
  if (request.method === 'PATCH') {
    // A rename writes to Drive: it waits for Pro, as every other write does.
    if (admin.included === false) {
      logSpace('rename', 'team_needs_pro', person);
      return fail('team_needs_pro');
    }
    const outcome = await mirror.rename(key, person, folderName!);
    logSpace('rename', outcome, person);
    if (outcome !== 'ok') return fail(outcome);
  }
  return json(await mirror.summary(key, person, admin.included));
}

/** POST /api/drive/pause `{ teamId, paused }`: an admin pauses the space's sync, or resumes it. */
export async function spacePause({ request, deps, person }: SpaceCtx): Promise<Response> {
  const body = await readObject(request);
  const teamId = body?.teamId;
  const paused = body?.paused;
  if (!isSpaceId(teamId) || typeof paused !== 'boolean') return fail('invalid_request');
  const admin = await standingOf(deps, teamId, person, 'pause');
  if (admin instanceof Response) return admin;
  const key = spaceKey(teamId);
  const mirror = deps.mirrors(teamId);
  if (!(await mirror.pause(key, person, paused))) return fail('not_connected');
  logSpace('pause', paused ? 'paused' : 'resumed', person);
  return json(await mirror.summary(key, person, admin.included));
}

/** POST /api/drive/state: a consent state for the space, an admin's only, refused up front while another
 *  admin's connection is there so they never leave for Google. */
export async function spaceState({ request, env, deps, person }: SpaceCtx): Promise<Response> {
  const body = await readObject(request);
  if (!body) return fail('invalid_request');
  const teamId = body.teamId;
  const folder = readTeamFolderName(body.folderName);
  if (!isSpaceId(teamId) || !folder) return fail('invalid_request');
  const admin = await standingOf(deps, teamId, person, 'state');
  if (admin instanceof Response) return admin;
  const refused = connectRefusal(admin, 'state', person);
  if (refused) return refused;
  const key = spaceKey(teamId);
  if (await deps.mirrors(teamId).takenBy(key, person)) {
    logSpace('state', 'team_already_connected', person);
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
  logSpace('state', 'ok', person);
  return json(answer);
}

/** POST /api/drive/connect, for the space its state names: the admin checked again (they may have stepped down since),
 *  then the space's object, which refuses a second admin's connection. */
export async function spaceConnect(
  { deps, person }: SpaceCtx,
  code: string,
  state: DriveState & { team: { id: string; folder: string } },
): Promise<Response> {
  const teamId = state.team.id;
  const admin = await standingOf(deps, teamId, person, 'connect');
  if (admin instanceof Response) return admin;
  // The tier again: the space may have dropped to Free while the admin was at Google.
  const refused = connectRefusal(admin, 'connect', person);
  if (refused) return refused;
  const key = spaceKey(teamId);
  const result = await deps
    .mirrors(teamId)
    .connectGoogle(
      key,
      { id: person, name: admin.name },
      code,
      state.redirectUri,
      state.team.folder,
    );
  logSpace('connect', result.outcome, person);
  if (result.outcome === 'google_failed') return fail('google_failed');
  if (result.outcome === 'team_already_connected') return fail('team_already_connected');
  const answer: DriveConnectAnswer = { outcome: result.outcome, returnTo: state.returnTo };
  return json(answer);
}

/** POST /api/drive/check `{ teamId }`: a pass now for the space (its card opened, Sync Now), at most every 30 s. */
export async function spaceCheck({ request, deps, person }: SpaceCtx): Promise<Response> {
  const teamId = (await readObject(request))?.teamId;
  if (!isSpaceId(teamId)) return fail('invalid_request');
  const admin = await standingOf(deps, teamId, person, 'check');
  if (admin instanceof Response) return admin;
  const key = spaceKey(teamId);
  const mirror = deps.mirrors(teamId);
  // On Free too: the pass's own gate keeps a paused sync paused, and resumes one whose space upgraded at once.
  const answer = await mirror.check(key);
  if ('refused' in answer) return fail(answer.refused);
  return json(await mirror.summary(key, person, admin.included));
}
