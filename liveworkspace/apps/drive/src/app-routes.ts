// The routes no browser calls (liveworkspace/docs/specs/005-drive/drive.md "The service"), reached over service bindings
// only (the zone and the routers forward /api/drive alone):
//   POST /app/changes               the index's change signal, `{ teamId, at, itemIds?, full? }`, with DRIVE_KEY_INDEX
//   POST /app/people/<id>/leaving   accounts, before a person leaves spaces or closes their account: `{ spaces, reason,
//                                   actorId, leaving? }`, with DRIVE_KEY_ACCOUNTS (drive.md "When it stops")

import { isDriveId } from '@liveworkspace/drive';
import { carriesKey } from './auth';
import { driveConfigured, type Env } from './env';
import { fail, json, noContent, notFound, readObject } from './http';
import { driveLog } from './log';
import type { SignalChange } from './mirror/mirror';
import { DRIVE_PICTURE_RECHECKS_MAX } from './mirror/picture';
import type { RouteDeps } from './routes';
import { spaceKey } from './mirror/team';
import { isSpaceId } from './team-routes';

const isPersonId = (value: unknown): value is string =>
  typeof value === 'string' && isDriveId(value) && !value.startsWith('guest_');

// The most spaces one call names (accounts sends more in turn): an object each.
const LEAVING_SPACES_MAX = 100;

/** What the index's signal says changed: `full`, or the ids it names (ids of another shape ignored). One over the
 *  most a read takes one by one is all the mirror keeps, so no more are read from the body. */
function signalChange(body: Record<string, unknown>): SignalChange {
  if (body.full === true) return { full: true };
  if (!Array.isArray(body.itemIds)) return {};
  const itemIds = body.itemIds.slice(0, DRIVE_PICTURE_RECHECKS_MAX + 1).filter(isDriveId);
  return itemIds.length > 0 ? { itemIds } : {};
}

/** `/app/…`: server to server. */
export async function handleApp(
  request: Request,
  env: Env,
  segments: string[],
  deps: RouteDeps,
): Promise<Response> {
  if (segments[1] === 'changes' && segments.length === 2 && request.method === 'POST') {
    if (!driveConfigured(env)) return fail('drive_not_configured');
    if (!(await carriesKey(request, env, 'DRIVE_KEY_INDEX'))) return fail('unauthorised');
    const body = await readObject(request);
    if (!body) return fail('invalid_request');
    if (!isSpaceId(body.teamId)) return fail('invalid_request');
    await deps.mirrors(body.teamId).signal(spaceKey(body.teamId), signalChange(body));
    return noContent();
  }
  if (
    segments[1] === 'people' &&
    segments[3] === 'leaving' &&
    segments.length === 4 &&
    request.method === 'POST'
  ) {
    if (!driveConfigured(env)) return fail('drive_not_configured');
    if (!(await carriesKey(request, env, 'DRIVE_KEY_ACCOUNTS'))) return fail('unauthorised');
    return leaving(segments[2], await readObject(request), deps);
  }
  return notFound();
}

// Every sync of the person's among `spaces` ended, each by its own object, before this answers: accounts ends their
// access only then. Any that can't be reached fails the whole request (503), and accounts asks again: `leaving`, the same
// for the same leaving, has those already stopped named again.
async function leaving(
  personId: unknown,
  body: Record<string, unknown> | null,
  deps: RouteDeps,
): Promise<Response> {
  const spaces = body?.spaces;
  const reason = body?.reason;
  const actorId = body?.actorId;
  const id = body?.leaving ?? null;
  if (
    !isPersonId(personId) ||
    !isPersonId(actorId) ||
    (id !== null && !isDriveId(id)) ||
    (reason !== 'left' && reason !== 'closed') ||
    !Array.isArray(spaces) ||
    spaces.length > LEAVING_SPACES_MAX ||
    !spaces.every(isSpaceId)
  )
    return fail('invalid_request');
  const ended = await Promise.all(
    [...new Set(spaces)].map(async (space) => {
      const mirror = deps.mirrors(space);
      const folderName = await mirror.leaving(spaceKey(space), personId, reason, actorId, id);
      return folderName === null ? [] : [{ space, folderName }];
    }),
  );
  const stopped = ended.flat();
  driveLog('leaving', { person: personId, reason, spaces: spaces.length, stopped: stopped.length });
  return json({ stopped });
}
