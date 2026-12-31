// The browser's routes (liveworkspace/docs/specs/005-drive/drive.md "The service"), under /api/drive on liveworkspace's origin and
// on each app's through its router. Every route but `config` needs a configured deployment (503 otherwise) and an
// account access token (401 otherwise). One space's sync is team-routes.ts's; what spans a person's spaces is here: whether
// any has one, what the Explorer shows of them, and Drive's Open with.

import { storageOutageOf } from '@liveworkspace/api-kit/request-failure';
import {
  DRIVE_MARKS_SPACES_MAX,
  isDriveId,
  type DriveAdminConnectionAnswer,
  type DriveConfigAnswer,
  type DriveErrorCode,
  type DriveImportAnswer,
  type DriveMarksAnswer,
  type DriveMemberConnectionAnswer,
  type DriveOpenAnswer,
  type DriveSpaceSync,
  type DriveStoppedReason,
} from '@liveworkspace/drive';
import { verifyDriveState } from '@liveworkspace/drive/server';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { callerOf, type Caller } from './auth';
import { driveConfigured, setting, type Env } from './env';
import { fail, json, notFound, readObject } from './http';
import type { IndexApi } from './index-api';
import { driveLog, driveWarn, errorKind } from './log';
import type { SignalChange, SpaceAdmin } from './mirror/mirror';
import { spaceKey } from './mirror/team';
import type { OpenTarget } from './open';
import {
  spaceCheck,
  spaceConnect,
  spaceConnection,
  spacePause,
  spaceState,
  type SpaceCtx,
} from './team-routes';

type Refusal = { refused: DriveErrorCode };

/** A space's object as the routes call it: the Durable Object's RPC surface (durable-object.ts), each call naming the
 *  space's key (`spaceKey`). */
export interface MirrorApi {
  connectGoogle(
    key: string,
    admin: SpaceAdmin,
    code: string,
    redirectUri: string,
    folderName: string,
  ): Promise<{
    outcome: 'connected' | 'no_refresh_token' | 'google_failed' | 'team_already_connected';
  }>;
  takenBy(key: string, adminId: string): Promise<boolean>;
  summary(
    key: string,
    viewerId: string,
    included: boolean | null,
  ): Promise<DriveAdminConnectionAnswer>;
  memberSummary(
    key: string,
    viewerId: string,
    included: boolean | null,
  ): Promise<DriveMemberConnectionAnswer>;
  rename(
    key: string,
    actorId: string,
    folderName: string,
  ): Promise<'ok' | 'not_connected' | 'needs_reconnect' | 'google_failed'>;
  pause(key: string, actorId: string, paused: boolean): Promise<boolean>;
  disconnect(key: string, actorId: string): Promise<boolean>;
  leaving(
    key: string,
    personId: string,
    reason: DriveStoppedReason,
    actorId: string,
    leaving: string | null,
  ): Promise<string | null>;
  signal(key: string, change?: SignalChange): Promise<void>;
  check(key: string): Promise<{ ok: true } | Refusal>;
  sync(key: string, viewerId: string, runs: boolean): Promise<DriveSpaceSync | null>;
  open(key: string, personId: string, target: OpenTarget): Promise<DriveOpenAnswer>;
  importFile(
    key: string,
    personId: string,
    target: OpenTarget,
  ): Promise<DriveImportAnswer | Refusal>;
}

export type RouteDeps = {
  // A space's object, by the space's id.
  mirrors: (spaceId: string) => MirrorApi;
  index: IndexApi;
  now: () => number;
};

const refused = (answer: object): answer is Refusal => 'refused' in answer;

// Open and import reach Google, the index and an app's door: a failure none of them names (a Google 5xx once the
// client stops retrying, a token endpoint outage, an index error, a door timeout) is `502 google_failed`, never a 500.
// A space's object out of reach is no upstream's failure: it goes on to the request-failure guard, a 503.
function unexpected(route: string, err: unknown, person: string): Response {
  if (storageOutageOf(err)) throw err;
  driveWarn(`${route}-failed`, { person, error: errorKind(err) });
  return fail('google_failed');
}

function logRoute(route: string, outcome: string, person?: string): void {
  driveLog(`route ${route}`, { outcome, ...(person ? { person } : {}) });
}

// The spaces a person may have a sync in: those their token names, and the space made for them until it names their own
// (own-space.md), which until then is theirs alone to run. Which of them
// have one is the index's to say, in one read, so none of the others' objects is woken; null when it can't.
async function syncedSpaces(
  deps: RouteDeps,
  caller: Caller,
): Promise<{ id: string; admin: boolean }[] | null> {
  const mine = { id: myWorkId(caller.id), admin: true };
  const all = caller.spaces.some((space) => space.own)
    ? caller.spaces
    : [mine, ...caller.spaces.filter((space) => space.id !== mine.id)];
  const mirrored = await deps.index.mirroredAmong(all.map((space) => space.id));
  return (
    mirrored && all.filter((space) => mirrored.includes(space.id)).slice(0, DRIVE_MARKS_SPACES_MAX)
  );
}

// Those of `spaces` with whether the person runs each now, one they are out of left out; null while the index can't say.
// Asked only where the token calls them an admin, which can be as old as the token. The space made for them is always
// theirs until it is a space like any other (own-space.md): then another admin can change their role in it.
// the items' names are for those who run the space now, and anyone else reads what a member does.
async function standingNow(
  deps: RouteDeps,
  caller: Caller,
  spaces: { id: string; admin: boolean }[],
): Promise<{ id: string; admin: boolean }[] | null> {
  const alone = caller.spaces.some((space) => space.own) ? null : myWorkId(caller.id);
  const now = await Promise.all(
    spaces.map(async (space) => {
      if (!space.admin || space.id === alone) return { ...space, in: true };
      const { admin, member } = await deps.index.spaceStanding(space.id, caller.id);
      return admin === null ? null : { id: space.id, admin, in: admin || member === true };
    }),
  );
  if (now.includes(null)) return null;
  return now.flatMap((space) => (space?.in ? [{ id: space.id, admin: space.admin }] : []));
}

// GET /api/drive/config: what the UI shows. Cheap: one read of the index's flags, no object woken, and a person with no
// token, or a guest, has no sync. When the index can't say, `connected` is true, so that the marks are asked for.
async function config(request: Request, env: Env, deps: RouteDeps): Promise<Response> {
  if (!driveConfigured(env)) {
    const off: DriveConfigAnswer = { enabled: false, connected: false, clientId: null };
    return json(off);
  }
  const caller = await callerOf(request, env);
  const spaces = caller ? await syncedSpaces(deps, caller) : [];
  const answer: DriveConfigAnswer = {
    enabled: true,
    connected: spaces === null || spaces.length > 0,
    clientId: setting(env.GOOGLE_CLIENT_ID) ?? null,
  };
  return json(answer);
}

const fileTarget = (body: Record<string, unknown> | null): OpenTarget | null => {
  if (!body || !isDriveId(body.fileId)) return null;
  const key = body.resourceKey;
  if (key !== undefined && key !== null && !isDriveId(key)) return null;
  return typeof key === 'string'
    ? { fileId: body.fileId, resourceKey: key }
    : { fileId: body.fileId };
};

// Drive's Open with, asked of each of the person's syncs in turn (drive.md "Open with"): only one they connected can read
// the file, and the first that knows it as an item's own file, or a copy of one, answers for all; else the first that
// could read it at all.
const OPEN_RANK: Record<DriveOpenAnswer['action'], number> = {
  open: 3,
  import: 2,
  not_ours: 1,
  allow_access: 0,
};
const isSure = (answer: DriveOpenAnswer) =>
  answer.action === 'open' || (answer.action === 'import' && answer.reason === 'copy');

async function openFile(
  deps: RouteDeps,
  caller: Caller,
  target: OpenTarget,
): Promise<DriveOpenAnswer | null> {
  const spaces = await syncedSpaces(deps, caller);
  if (!spaces) return null;
  let best: DriveOpenAnswer = { action: 'allow_access' };
  for (const { id } of spaces.filter((space) => space.admin)) {
    const answer = await deps.mirrors(id).open(spaceKey(id), caller.id, target);
    if (isSure(answer)) return answer;
    if (OPEN_RANK[answer.action] > OPEN_RANK[best.action]) best = answer;
  }
  return best;
}

async function importFile(
  deps: RouteDeps,
  caller: Caller,
  target: OpenTarget,
): Promise<DriveImportAnswer | Refusal> {
  const spaces = await syncedSpaces(deps, caller);
  if (!spaces) return { refused: 'team_unavailable' };
  let answer: DriveImportAnswer | Refusal = { refused: 'not_connected' };
  for (const { id } of spaces.filter((space) => space.admin)) {
    answer = await deps.mirrors(id).importFile(spaceKey(id), caller.id, target);
    // Not a sync of theirs, or one whose Google account can't read it: another may.
    if (!refused(answer) || !['not_connected', 'not_found'].includes(answer.refused)) return answer;
  }
  return answer;
}

type Handler = (ctx: SpaceCtx & { caller: Caller }) => Promise<Response>;

const ROUTES: Record<string, Partial<Record<string, Handler>>> = {
  'team-connection': { GET: spaceConnection, PATCH: spaceConnection, DELETE: spaceConnection },
  state: { POST: spaceState },
  pause: { POST: spacePause },
  check: { POST: spaceCheck },

  connect: {
    POST: async (ctx) => {
      const { request, env, deps, person } = ctx;
      const body = await readObject(request);
      const code = body?.code;
      const stateValue = body?.state;
      if (typeof code !== 'string' || !code || typeof stateValue !== 'string' || !stateValue)
        return fail('invalid_request');
      const state = await verifyDriveState(env.DRIVE_TOKEN_KEY!, stateValue, person, deps.now());
      const team = state?.team;
      if (!state || !team) {
        logRoute('connect', 'invalid_state', person);
        return fail('invalid_state');
      }
      return spaceConnect(ctx, code, { ...state, team });
    },
  },

  marks: {
    GET: async ({ deps, caller }) => {
      const claimed = await syncedSpaces(deps, caller);
      const spaces = claimed && (await standingNow(deps, caller, claimed));
      if (!spaces) return fail('team_unavailable');
      const synced = await Promise.all(
        spaces.map(({ id, admin }) => deps.mirrors(id).sync(spaceKey(id), caller.id, admin)),
      );
      const answer: DriveMarksAnswer = { spaces: synced.filter((sync) => sync !== null) };
      return json(answer);
    },
  },

  open: {
    POST: async ({ request, deps, person, caller }) => {
      const target = fileTarget(await readObject(request));
      if (!target) return fail('invalid_request');
      try {
        const answer = await openFile(deps, caller, target);
        logRoute('open', answer?.action ?? 'team_unavailable', person);
        return answer ? json(answer) : fail('team_unavailable');
      } catch (err) {
        return unexpected('open', err, person);
      }
    },
  },

  import: {
    POST: async ({ request, deps, person, caller }) => {
      const target = fileTarget(await readObject(request));
      if (!target) return fail('invalid_request');
      try {
        const answer = await importFile(deps, caller, target);
        logRoute('import', refused(answer) ? answer.refused : 'ok', person);
        return refused(answer) ? fail(answer.refused) : json(answer);
      } catch (err) {
        return unexpected('import', err, person);
      }
    },
  },
};

/** `/api/drive/<route>`. */
export async function handleBrowser(
  request: Request,
  env: Env,
  route: string,
  deps: RouteDeps,
): Promise<Response> {
  if (route === 'config') return request.method === 'GET' ? config(request, env, deps) : notFound();
  const handler = Object.hasOwn(ROUTES, route) ? ROUTES[route]?.[request.method] : undefined;
  if (!handler) return notFound();
  if (!driveConfigured(env)) return fail('drive_not_configured');
  // A signed-in person only: a guest token, an API token or none is refused.
  const caller = await callerOf(request, env);
  if (!caller) {
    logRoute(route, 'unauthorised');
    return fail('unauthorised');
  }
  return handler({ request, env, deps, person: caller.id, caller });
}
