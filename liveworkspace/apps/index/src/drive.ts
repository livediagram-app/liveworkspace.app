// The Google Drive mirror's side of the index (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The index", "A
// team's mirror"): the per-person `drive_mirrored` flag (`/app/people/:id/drive`), a team's flag with its audit rows
// (`/app/teams/:id/drive`), and the change signal that tells the service a flagged person's own items or folders, or a
// flagged team's, changed. Its key, and acting for a person or a team with it, are auth.ts's.
//
// A request collects the people whose personal items or folders it changed, and the teams whose items or folders it
// changed (touchItem), with the items it moved or deleted for good while live, and once it has answered, one indexed
// read each finds which of them are flagged and each is signalled once. Without the DRIVE binding nothing is read or
// sent, so a deployment with no one connected pays nothing.

import {
  personScope,
  subscriptionClientOf,
  teamScope,
  type OwnerScope,
} from '@liveworkspace/subscription';
import {
  accountsAdminTeams,
  accountsPeopleNames,
  type AdminTeams,
  type PeopleNames,
} from './accounts-access';
import { eachLimited } from './app-calls';
import { isDriveCaller } from './auth';
import { isId } from './codec';
import { APP_CALL_CONCURRENCY } from './config';
import type { Env } from './env';
import { badRequest, forbidden, json, noContent, notFound, readObject, unauthorized } from './http';
import { driveAuditStatement } from './team-audit';

// The service's change route, reached through the DRIVE binding (the host is never looked up).
const CHANGES_URL = 'https://drive/app/changes';

// The most item ids one signal names: past it the signal asks for a whole read instead (the mirror reads at most
// ten on their own in a pass, so a whole read is what it would do anyway).
export const DRIVE_SIGNAL_ITEMS_MAX = 100;

// The people a request changed the personal items or folders of, and the teams it changed the items or folders of
// (keyed `team:<id>`; an account id never holds a `:`), each signalled at most once, with the ids of the items it
// moved or deleted for good while live: those leave updatedAt alone, so the mirror's read of what changed can't see
// them, and it reads each on its own (liveworkspace/docs/specs/005-drive/drive.md "Cadence").
export type DriveTouched = Map<string, Set<string>>;

const TEAM_KEY = 'team:';
export const teamDriveKey = (teamId: string) => `${TEAM_KEY}${teamId}`;

// An item or folder row before or after a change: a personal one is its owner's mirror's, a team's the team's.
// `moved` names the item when the change leaves its updatedAt alone (a move, a delete for good of a live item).
export function touchItem(
  touched: DriveTouched,
  row: { owner_id: string; team_id: string | null },
  moved?: string,
): void {
  const key = row.team_id === null ? row.owner_id : teamDriveKey(row.team_id);
  let ids = touched.get(key);
  if (!ids) {
    ids = new Set();
    touched.set(key, ids);
  }
  if (moved !== undefined) ids.add(moved);
}

// The signal's body: whose (a person's or a team's), the moved ids when there are any, a whole read when asked or
// past DRIVE_SIGNAL_ITEMS_MAX.
function signalBody(
  key: string,
  at: number,
  moved: ReadonlySet<string> | undefined,
  full: boolean,
): Record<string, unknown> {
  const who = key.startsWith(TEAM_KEY) ? { teamId: key.slice(TEAM_KEY.length) } : { personId: key };
  const itemIds = [...(moved ?? [])];
  if (full || itemIds.length > DRIVE_SIGNAL_ITEMS_MAX) return { ...who, at, full: true };
  return itemIds.length > 0 ? { ...who, at, itemIds } : { ...who, at };
}

// Tells the service, for each flagged person among `people`, that their mirror has something to catch up on: with
// a DriveTouched, the items each moved; with `full`, that the next read must be whole (a change that moved many at
// once, such as a guest's work merged in). One read of the flag for all of them; never throws: a failure is logged
// and the fallback check catches up.
export async function sendDriveSignals(
  env: Env,
  people: Iterable<string> | DriveTouched,
  at = Date.now(),
  options: { full?: boolean } = {},
): Promise<void> {
  const drive = env.DRIVE;
  if (!drive) return;
  const touched: DriveTouched =
    people instanceof Map ? people : new Map([...people].map((id) => [id, new Set<string>()]));
  // A guest is never flagged.
  const keys = [...touched.keys()];
  const persons = keys.filter((id) => !id.startsWith('guest_') && !id.startsWith(TEAM_KEY));
  const teams = keys.flatMap((k) => (k.startsWith(TEAM_KEY) ? [k.slice(TEAM_KEY.length)] : []));
  if (persons.length === 0 && teams.length === 0) return;
  try {
    const db = env.INDEX_DB;
    const [flaggedPeople, flaggedTeams] = await Promise.all([
      persons.length === 0
        ? []
        : db
            .prepare(
              'SELECT person_id FROM drive_people WHERE person_id IN (SELECT value FROM json_each(?))',
            )
            .bind(JSON.stringify(persons))
            .all<{ person_id: string }>()
            .then((r) => r.results.map((row) => row.person_id)),
      teams.length === 0
        ? []
        : db
            .prepare(
              'SELECT team_id FROM drive_teams WHERE team_id IN (SELECT value FROM json_each(?))',
            )
            .bind(JSON.stringify(teams))
            .all<{ team_id: string }>()
            .then((r) => r.results.map((row) => teamDriveKey(row.team_id))),
    ]);
    const flagged = [...flaggedPeople, ...flaggedTeams];
    if (flagged.length === 0) return;
    const key = env.DRIVE_KEY_INDEX?.trim() ?? '';
    await eachLimited(flagged, APP_CALL_CONCURRENCY, async (who) => {
      try {
        const res = await drive.fetch(CHANGES_URL, {
          method: 'POST',
          headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
          body: JSON.stringify(signalBody(who, at, touched.get(who), options.full === true)),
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

// /app/people/:id/drive with the service's key: PUT sets the flag, DELETE clears it, GET reads it with
// whether My Work's tier has Google Drive sync (`included`, drive.md "Pro"), null when that can't be learnt.
export async function handleDriveFlag(
  request: Request,
  env: Env,
  personId: string,
  included: DriveIncluded = personDriveIncluded(env),
): Promise<Response> {
  if (!(await isDriveCaller(request, env))) return unauthorized();
  if (!isId(personId) || personId.includes(':')) return badRequest();
  // A guest has no lasting identity to mirror.
  if (personId.startsWith('guest_')) return forbidden();
  const db = env.INDEX_DB;
  if (request.method === 'PUT') {
    // Set again, it keeps the moment it was first set.
    await db
      .prepare('INSERT INTO drive_people (person_id, since) VALUES (?, ?) ON CONFLICT DO NOTHING')
      .bind(personId, Date.now())
      .run();
    return noContent();
  }
  if (request.method === 'DELETE') {
    await db.prepare('DELETE FROM drive_people WHERE person_id = ?').bind(personId).run();
    return noContent();
  }
  if (request.method === 'GET') {
    const [row, has] = await Promise.all([
      db
        .prepare('SELECT 1 AS found FROM drive_people WHERE person_id = ?')
        .bind(personId)
        .first<{ found: number }>(),
      included(personId),
    ]);
    return json({ mirrored: row !== null, included: has });
  }
  return notFound();
}

/** Whether a space's tier has Google Drive sync (drive.md "Pro"), by account id or team id: `true` with Pro off, the
 *  space's `driveSync` (its own or its organisation's) with it on, and null while the subscription service can't say
 *  and nothing of the space's is remembered: an outage never reads as Free here, so it never pauses a mirror. On the
 *  client's minute cache, so a pass or a card read asks the service at most once a minute a space. */
export type DriveIncluded = (id: string) => Promise<boolean | null>;

function driveIncluded(env: Env, scopeOf: (id: string) => OwnerScope): DriveIncluded {
  return async (id) => {
    const client = subscriptionClientOf(env, 'liveworkspace.app');
    const entitlement = await client.confirmedEntitlement(scopeOf(id));
    if (entitlement === null) return true;
    if (entitlement === 'unknown') return null;
    return entitlement.limits.driveSync;
  };
}

/** A person's My Work. */
export const personDriveIncluded = (env: Env): DriveIncluded => driveIncluded(env, personScope);

/** Any other space. */
export const teamDriveIncluded = (env: Env): DriveIncluded => driveIncluded(env, teamScope);

// The most a team's Drive folder name may be (drive.md "The folder").
export const DRIVE_FOLDER_NAME_MAX = 100;

const readFolderName = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  return name.length > 0 && name.length <= DRIVE_FOLDER_NAME_MAX ? name : null;
};

/** /app/teams/:id/drive with the service's key (drive.md "A team's mirror", "The index's side"): `GET ?person=`
 *  answers whether the team is mirrored, whether that person runs it now (accounts' answer, null when it can't say)
 *  and whether the team's tier has the mirror (`included`), with `&name=1` their name now too (null
 *  when accounts doesn't know it); `PUT`, `PATCH` and `DELETE` set the flag, note a renamed folder, or clear it, each
 *  with its audit row in one batch. */
export async function handleTeamDriveFlag(
  request: Request,
  env: Env,
  teamId: string,
  adminTeams: AdminTeams = accountsAdminTeams(env),
  peopleNames: PeopleNames = accountsPeopleNames(env),
  included: DriveIncluded = teamDriveIncluded(env),
): Promise<Response> {
  if (!(await isDriveCaller(request, env))) return unauthorized();
  if (!isId(teamId) || teamId.includes(':')) return badRequest();
  const db = env.INDEX_DB;
  if (request.method === 'GET') {
    const query = new URL(request.url).searchParams;
    const person = query.get('person') ?? '';
    if (!isId(person) || person.includes(':') || person.startsWith('guest_')) return badRequest();
    const named = query.get('name') === '1';
    const [row, runs, names, has] = await Promise.all([
      db
        .prepare('SELECT 1 AS found FROM drive_teams WHERE team_id = ?')
        .bind(teamId)
        .first<{ found: number }>(),
      adminTeams(person),
      named ? peopleNames([person]) : null,
      included(teamId),
    ]);
    return json({
      mirrored: row !== null,
      admin: runs ? runs.has(teamId) : null,
      included: has,
      ...(named ? { name: names?.get(person) ?? null } : {}),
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
  if (request.method === 'PATCH') {
    const from = readFolderName(body?.from);
    if (!from) return badRequest();
    await driveAuditStatement(db, {
      type: 'drive_folder_changed',
      teamId,
      actorId,
      folder,
      from,
      at,
    }).run();
    return noContent();
  }
  const connected = request.method === 'PUT';
  await db.batch([
    connected
      ? db
          .prepare('INSERT INTO drive_teams (team_id, since) VALUES (?, ?) ON CONFLICT DO NOTHING')
          .bind(teamId, at)
      : db.prepare('DELETE FROM drive_teams WHERE team_id = ?').bind(teamId),
    driveAuditStatement(db, {
      type: connected ? 'drive_connected' : 'drive_disconnected',
      teamId,
      actorId,
      folder,
      at,
    }),
  ]);
  return noContent();
}
