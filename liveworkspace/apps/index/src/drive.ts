// The Google Drive sync's side of the index (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The index"): each
// space's flag with its audit rows (`/app/teams/:id/drive`), which of a person's spaces have one (`/app/drive/spaces`), and
// the change signal that tells the service a flagged space's items or folders changed. Its key, and acting for a space with
// it, are auth.ts's. A space is a team's id, or `my_<accountId>` for a My Work.
//
// A request collects the spaces whose items or folders it changed (touchItem), with the items it moved or deleted for
// good while live, and once it has answered, one indexed read finds which of them are flagged and each is signalled
// once. Without the DRIVE binding nothing is read or sent, so a deployment with no one connected pays nothing.

import {
  personScope,
  subscriptionClientOf,
  teamScope,
  type OwnerScope,
} from '@liveworkspace/subscription';
import {
  accountsAccount,
  accountsPeopleNames,
  accountsTeamStanding,
  type AccountNow,
  type PeopleNames,
  type TeamStanding,
} from './accounts-access';
import { eachLimited } from './app-calls';
import { isDriveCaller } from './auth';
import { isId } from './codec';
import { APP_CALL_CONCURRENCY } from './config';
import { myWorkId, myWorkOwner } from './my-work';
import type { Env } from './env';
import { badRequest, json, noContent, notFound, readObject, unauthorized } from './http';
import { driveAuditStatement } from './team-audit';

// The service's change route, reached through the DRIVE binding (the host is never looked up).
const CHANGES_URL = 'https://drive/app/changes';

// The most item ids one signal names: past it the signal asks for a whole read instead (the mirror reads at most
// ten on their own in a pass, so a whole read is what it would do anyway).
export const DRIVE_SIGNAL_ITEMS_MAX = 100;

// The spaces a request changed the items or folders of, each signalled at most once, with the ids of the items it
// moved or deleted for good while live: those leave updatedAt alone, so the sync's read of what changed can't see
// them, and it reads each on its own (liveworkspace/docs/specs/005-drive/drive.md "Cadence").
export type DriveTouched = Map<string, Set<string>>;

// An item or folder row before or after a change, in its team or in its owner's My Work.
// `moved` names the item when the change leaves its updatedAt alone (a move, a delete for good of a live item).
export function touchItem(
  touched: DriveTouched,
  row: { owner_id: string; team_id: string | null },
  moved?: string,
): void {
  const space = row.team_id ?? myWorkId(row.owner_id);
  let ids = touched.get(space);
  if (!ids) {
    ids = new Set();
    touched.set(space, ids);
  }
  if (moved !== undefined) ids.add(moved);
}

// The signal's body: the space, the moved ids when there are any, a whole read when asked or past
// DRIVE_SIGNAL_ITEMS_MAX.
function signalBody(
  space: string,
  at: number,
  moved: ReadonlySet<string> | undefined,
  full: boolean,
): Record<string, unknown> {
  const which = { teamId: space, at };
  const itemIds = [...(moved ?? [])];
  if (full || itemIds.length > DRIVE_SIGNAL_ITEMS_MAX) return { ...which, full: true };
  return itemIds.length > 0 ? { ...which, itemIds } : which;
}

// Those of `spaces` that have a sync.
async function flaggedAmong(env: Env, spaces: readonly string[]): Promise<string[]> {
  const { results } = await env.INDEX_DB.prepare(
    'SELECT team_id FROM drive_teams WHERE team_id IN (SELECT value FROM json_each(?))',
  )
    .bind(JSON.stringify(spaces))
    .all<{ team_id: string }>();
  return results.map((row) => row.team_id);
}

// Tells the service, for each flagged space among `spaces`, that its sync has something to catch up on: with
// a DriveTouched, the items each moved; with `full`, that the next read must be whole (a change that moved many at
// once, such as a guest's work merged in). One read of the flags for all of them; never throws: a failure is logged
// and the fallback check catches up.
export async function sendDriveSignals(
  env: Env,
  spaces: Iterable<string> | DriveTouched,
  at = Date.now(),
  options: { full?: boolean } = {},
): Promise<void> {
  const drive = env.DRIVE;
  if (!drive) return;
  const touched: DriveTouched =
    spaces instanceof Map ? spaces : new Map([...spaces].map((id) => [id, new Set<string>()]));
  // A guest's My Work never has one.
  const keys = [...touched.keys()].filter((id) => !myWorkOwner(id)?.startsWith('guest_'));
  if (keys.length === 0) return;
  try {
    const flagged = await flaggedAmong(env, keys);
    if (flagged.length === 0) return;
    const key = env.DRIVE_KEY_INDEX?.trim() ?? '';
    await eachLimited(flagged, APP_CALL_CONCURRENCY, async (space) => {
      try {
        const res = await drive.fetch(CHANGES_URL, {
          method: 'POST',
          headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
          body: JSON.stringify(signalBody(space, at, touched.get(space), options.full === true)),
        });
        if (!res.ok) console.warn('index: drive-signal failed', { status: res.status });
      } catch (err) {
        console.warn('index: drive-signal failed', { status: 0, error: String(err) });
      }
    });
  } catch (err) {
    console.error('index: drive-signal failed', { status: 0, error: String(err) });
  }
}

// The most spaces one read of the flags names (`/app/drive/spaces`).
export const DRIVE_SPACES_MAX = 100;

/** GET /app/drive/spaces?ids=<ids> with the service's key: those of the named spaces that have a sync, in one read. */
export async function handleDriveSpaces(request: Request, env: Env): Promise<Response> {
  if (!(await isDriveCaller(request, env))) return unauthorized();
  if (request.method !== 'GET') return notFound();
  const ids = (new URL(request.url).searchParams.get('ids') ?? '').split(',').filter(Boolean);
  if (ids.length > DRIVE_SPACES_MAX || !ids.every(isId)) return badRequest();
  return json({ mirrored: ids.length === 0 ? [] : await flaggedAmong(env, ids) });
}

/** Whether a space's tier has Google Drive sync (drive.md "Pro"): `true` with Pro off, the space's `driveSync` (its own or
 *  its organisation's) with it on, and null while the subscription service can't say and nothing of the space's is
 *  remembered: an outage never reads as Free here, so it never pauses a sync. On the client's minute cache, so a pass or
 *  a card read asks the service at most once a minute a space. */
export type DriveIncluded = (spaceId: string) => Promise<boolean | null>;

const payerOf = (spaceId: string): OwnerScope => {
  const owner = myWorkOwner(spaceId);
  return owner === null ? teamScope(spaceId) : personScope(owner);
};

export function driveIncluded(env: Env): DriveIncluded {
  return async (spaceId) => {
    const client = subscriptionClientOf(env, 'liveworkspace.app');
    const entitlement = await client.confirmedEntitlement(payerOf(spaceId));
    if (entitlement === null) return true;
    if (entitlement === 'unknown') return null;
    return entitlement.limits.driveSync;
  };
}

// The most a space's Drive folder name may be (drive.md "The folder").
export const DRIVE_FOLDER_NAME_MAX = 100;

const readFolderName = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  return name.length > 0 && name.length <= DRIVE_FOLDER_NAME_MAX ? name : null;
};

/** /app/teams/:id/drive with the service's key, for any space, a My Work included. `GET ?person=` answers whether it has
 *  a sync, whether that person runs it and is in it now (accounts' answer, null when it can't say; a My Work's owner
 *  does, shared or not, while their account is there) and whether its tier has the sync (`included`), with `&name=1` their name now too
 *  (null when accounts doesn't know it). `PUT` sets the flag, `DELETE` clears it and `PATCH` notes a renamed folder, a pause
 *  or a resume, each with its audit row in one batch; a `quiet` PUT logs nothing. */
export async function handleTeamDriveFlag(
  request: Request,
  env: Env,
  teamId: string,
  teamStanding: TeamStanding = accountsTeamStanding(env),
  peopleNames: PeopleNames = accountsPeopleNames(env),
  included: DriveIncluded = driveIncluded(env),
  accountNow: AccountNow = accountsAccount(env),
): Promise<Response> {
  if (!(await isDriveCaller(request, env))) return unauthorized();
  if (!isId(teamId) || teamId.includes(':')) return badRequest();
  const db = env.INDEX_DB;
  if (request.method === 'GET') {
    const query = new URL(request.url).searchParams;
    const person = query.get('person') ?? '';
    if (!isId(person) || person.includes(':') || person.startsWith('guest_')) return badRequest();
    const named = query.get('name') === '1';
    // A My Work's owner is in no team for it: they run it while they have an account, asked with their name in one call.
    // Closed, they are out of it, so a sync no stop reached ends at its next pass, before it reads an emptied space.
    const standingOf = async () => {
      if (myWorkOwner(teamId) === person) {
        const account = await accountNow(person);
        if (account === null || account === 'none') return { standing: account, name: null };
        return { standing: 'admin' as const, name: account.name };
      }
      const [standing, names] = await Promise.all([
        teamStanding(person, teamId),
        named ? peopleNames([person]) : null,
      ]);
      return { standing, name: names?.get(person) ?? null };
    };
    const [flagged, { standing, name }, has] = await Promise.all([
      flaggedAmong(env, [teamId]),
      standingOf(),
      included(teamId),
    ]);
    return json({
      mirrored: flagged.length > 0,
      admin: standing && standing === 'admin',
      member: standing && standing !== 'none',
      included: has,
      ...(named ? { name } : {}),
    });
  }
  if (request.method !== 'PUT' && request.method !== 'PATCH' && request.method !== 'DELETE')
    return notFound();
  const body = await readObject(request);
  const actorId = body?.actorId;
  const folder = readFolderName(body?.folderName);
  if (typeof actorId !== 'string' || !isId(actorId) || actorId.includes(':') || !folder)
    return badRequest();
  const at = Date.now();
  const audit = { teamId, actorId, folder, at };
  if (request.method === 'PATCH') {
    if (typeof body?.paused === 'boolean') {
      const type = body.paused ? 'drive_paused' : 'drive_resumed';
      await driveAuditStatement(db, { ...audit, type }).run();
      return noContent();
    }
    const from = readFolderName(body?.from);
    if (!from) return badRequest();
    await driveAuditStatement(db, { ...audit, type: 'drive_folder_changed', from }).run();
    return noContent();
  }
  if (request.method === 'PUT') {
    await db.batch([
      // Set again, it keeps the moment it was first set.
      db
        .prepare('INSERT INTO drive_teams (team_id, since) VALUES (?, ?) ON CONFLICT DO NOTHING')
        .bind(teamId, at),
      ...(body?.quiet === true
        ? []
        : [driveAuditStatement(db, { ...audit, type: 'drive_connected' })]),
    ]);
    return noContent();
  }
  const stopped = body?.stopped;
  if (stopped !== undefined && stopped !== 'left' && stopped !== 'closed') return badRequest();
  await db.batch([
    db.prepare('DELETE FROM drive_teams WHERE team_id = ?').bind(teamId),
    driveAuditStatement(
      db,
      stopped
        ? { ...audit, type: 'drive_stopped', reason: stopped }
        : { ...audit, type: 'drive_disconnected' },
    ),
  ]);
  return noContent();
}
