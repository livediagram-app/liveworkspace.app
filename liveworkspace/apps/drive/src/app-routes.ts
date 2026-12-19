// The routes no browser calls (liveworkspace/docs/specs/005-drive/drive.md "The service"):
//   POST   /api/drive/push        Google's change notifications: the channel token names the person
//   POST   /app/changes           the index's change signal, `{ personId | teamId, at, itemIds?, full? }`, with
//                                  DRIVE_KEY_INDEX (a team's goes to the team's object, drive.md "A team's mirror")
//   DELETE /app/people/<id>       accounts' account deletion, with DRIVE_KEY_ACCOUNTS
// The /app routes are reached over service bindings only; the zone and the routers forward /api/drive alone.

import { isDriveId } from '@liveworkspace/drive';
import { carriesKey } from './auth';
import { channelPerson } from './channel-token';
import { driveConfigured, type Env } from './env';
import { fail, noContent, notFound, readObject } from './http';
import { driveLog, driveWarn, errorKind } from './log';
import type { SignalChange } from './mirror/mirror';
import { DRIVE_PICTURE_RECHECKS_MAX } from './mirror/picture';
import type { RouteDeps } from './routes';
import { teamKey } from './mirror/team';
import { isTeamId } from './team-routes';

const isPersonId = (value: unknown): value is string =>
  typeof value === 'string' && isDriveId(value) && !value.startsWith('guest_');

/** What the index's signal says changed: `full`, or the ids it names (ids of another shape ignored). One over the
 *  most a read takes one by one is all the mirror keeps, so no more are read from the body. */
function signalChange(body: Record<string, unknown>): SignalChange {
  if (body.full === true) return { full: true };
  if (!Array.isArray(body.itemIds)) return {};
  const itemIds = body.itemIds.slice(0, DRIVE_PICTURE_RECHECKS_MAX + 1).filter(isDriveId);
  return itemIds.length > 0 ? { itemIds } : {};
}

/** Google's notification: always 200 at once (Google backs off a slow or failing address), the signal after it. */
export async function handlePush(request: Request, env: Env, deps: RouteDeps): Promise<Response> {
  if (request.method !== 'POST') return notFound();
  await request.body?.cancel();
  // A channel opened before Drive was switched off still calls: a non-2xx would only make Google retry and back off.
  if (!driveConfigured(env)) {
    driveWarn('push-unconfigured', { channel: request.headers.get('X-Goog-Channel-ID') });
    return new Response(null, { status: 200 });
  }
  // `sync` opens every channel: nothing has changed yet.
  if (request.headers.get('X-Goog-Resource-State') === 'sync')
    return new Response(null, { status: 200 });
  const person = await channelPerson(
    env.DRIVE_TOKEN_KEY!,
    request.headers.get('X-Goog-Channel-Token'),
  );
  if (!person) {
    driveWarn('push-refused', { channel: request.headers.get('X-Goog-Channel-ID') });
    return new Response(null, { status: 200 });
  }
  deps.waitUntil(
    deps
      .mirrors(person)
      .signal(person)
      .catch((err: unknown) => driveWarn('push-signal-failed', { person, error: errorKind(err) })),
  );
  return new Response(null, { status: 200 });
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
    const key = isPersonId(body.personId)
      ? body.personId
      : isTeamId(body.teamId)
        ? teamKey(body.teamId)
        : null;
    if (!key) return fail('invalid_request');
    await deps.mirrors(key).signal(key, signalChange(body));
    return noContent();
  }
  if (segments[1] === 'people' && segments.length === 3 && request.method === 'DELETE') {
    if (!driveConfigured(env)) return fail('drive_not_configured');
    if (!(await carriesKey(request, env, 'DRIVE_KEY_ACCOUNTS'))) return fail('unauthorised');
    const personId = segments[2];
    if (!isPersonId(personId)) return fail('invalid_request');
    const had = await deps.mirrors(personId).disconnect(personId);
    driveLog('account-deleted', { person: personId, connected: had });
    // 404: they never connected, which accounts takes as done.
    return had ? noContent() : notFound();
  }
  return notFound();
}
