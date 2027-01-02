// Making an item (items.ts).

import { inTeamNow } from '../fresh-teams';
import {
  FILE_KIND,
  isPrivateFile,
  isApp,
  type App,
  ITEM_SOURCES,
  APP_KINDS,
  parseItemAgent,
  type ItemAgent,
  type ItemSource,
} from '@liveworkspace/index-client';
import type { Person } from '../auth';
import { folderPlace, newFilePlace, ownPlace } from '../new-file-place';
import { type Place, placeOf, settleOwnSpace } from '../own-spaces';
import { isId } from '../codec';
import { defaultPlacement } from '../default-placement';
import { touchItem } from '../drive';
import { INTENT_MAX } from '../config';
import type { PersonContext } from '../context';
import type { Env } from '../env';
import { FOLDER_IN, readTitle, getFolderRow } from '../folders';
import { signingKey, mintGrant } from '../grants';
import { readObject, badRequest, forbidden, notFound, fail, conflict, json } from '../http';
import { type ItemRow, type Access, decorate, memberAccess } from '../rows';
import { eventStatements } from '../events';
import { isAccount } from '../makers';
import { drainTombstonesSoon } from '../purge';
import { NAME_TAKEN } from '../files/free-name';
import { DEFAULT_TITLE } from './shared';

export async function itemFor(env: Env, person: Person | null, row: ItemRow, access: Access) {
  const [item] = await decorate(env, person, [row], new Map([[row.id, access]]));
  return item!;
}

export const optionalId = (value: unknown): value is string | null | undefined =>
  value === undefined || value === null || isId(value);

/** Where a new item goes, from what its maker named (`teamId`, `folderId`, both checked ids already): the place and the
 *  folder in it, or the refusal. `app` null: a file, which has no default folder of its own. */
export async function askedPlace(
  env: Env,
  person: Person,
  body: Record<string, unknown>,
  app: App | null,
  intent: unknown = null,
): Promise<{ place: Place; folderId: string | null } | Response> {
  const teamId = (body.teamId as string | null | undefined) ?? null;
  let place: Place;
  let folderId = (body.folderId as string | null | undefined) ?? null;
  // A file kept in this browser until now was theirs alone, and a private one is never put where others read it because
  // nothing said where. Each stays theirs where it names no place.
  const kept =
    (body.synced === true || (app !== null && isPrivateFile(app))) &&
    teamId === null &&
    folderId === null
      ? await ownPlace(env, person)
      : null;
  // No place named (no `folderId` key, no team) and an intent: the person's default folder for it, if any.
  const placed =
    !('folderId' in body) && teamId === null && intent !== null && app !== null
      ? await defaultPlacement(env, person, app, intent as string)
      : null;
  if (placed && (!kept || placed.scope === kept.scope)) {
    folderId = placed.folderId;
    place = { ownerId: placed.ownerId, teamId: placed.teamId, scope: placed.scope };
  } else if (kept) {
    place = kept;
  } else if (teamId !== null || folderId !== null) {
    place = await placeOf(env, person, teamId);
    if (folderId) {
      const folder = await getFolderRow(env, folderId);
      if (folder && folder.scope !== place.scope && teamId === null)
        place = (await folderPlace(env, person, folder)) ?? place;
      if (!folder || folder.scope !== place.scope) return notFound('folder_not_found');
    }
  } else {
    // Neither: their default space, or the top of their own when that is what a null says (new-file-place.ts).
    const found = await newFilePlace(env, person, {
      unnamed: !('folderId' in body) && !('teamId' in body),
      canAsk: body.ask === true,
    });
    if (found instanceof Response) return found;
    place = found;
  }
  return { place, folderId };
}

// POST /items: the index makes the id; the item's Durable Object starts empty when first opened with
// the grant.
export async function createItem(ctx: PersonContext): Promise<Response> {
  const { request, env, person } = ctx;
  const body = await readObject(request);
  if (!body) return badRequest();
  if (!isApp(body.app)) return badRequest('invalid_app');
  // An app acting for a person makes its own kind only.
  if (person.app && person.app !== body.app) return forbidden('wrong_app');
  const title = body.title === undefined ? DEFAULT_TITLE : readTitle(body.title);
  if (!title) return badRequest('invalid_title');
  if (!optionalId(body.teamId)) return badRequest('invalid_team');
  if (!optionalId(body.folderId)) return badRequest('invalid_folder');
  // A client may name the id it minted (an offline item synced up, an API client that made one): 409
  // `item_exists` when it is taken, 409 `item_purging` while a purged item of that id still has content in its app
  // (below).
  if (body.id !== undefined && !isId(body.id)) return badRequest('invalid_body');
  const intent = body.intent ?? null;
  if (intent !== null && (typeof intent !== 'string' || intent.length > INTENT_MAX)) {
    return badRequest();
  }
  const source = body.source ?? null;
  if (source !== null && !(ITEM_SOURCES as readonly unknown[]).includes(source))
    return badRequest();
  // The agent an API client's create was made by (Work Tracker 1381), for its `created` event.
  const agent = parseItemAgent(body.agent);
  if (agent === undefined) return badRequest('invalid_agent');
  const teamId = body.teamId ?? null;
  if (teamId && !(await inTeamNow(env, person, teamId))) return forbidden('not_team_member');
  const placed = await askedPlace(env, person, body, body.app, intent);
  if (placed instanceof Response) return placed;
  const { place, folderId } = placed;
  // Without a key there would be no grant to open it with: refuse before making the row.
  if (!(await signingKey(env))) return fail(503, 'grants_unavailable');

  const now = Date.now();
  const row: ItemRow & { app: App } = {
    id: (body.id as string | undefined) ?? crypto.randomUUID(),
    app: body.app,
    kind: APP_KINDS[body.app],
    owner_id: place.ownerId,
    team_id: place.teamId,
    scope: place.scope,
    folder_id: folderId,
    title,
    source: source as ItemSource | null,
    intent: intent as string | null,
    summary: '{}',
    created_at: now,
    updated_at: now,
    trashed_at: null,
    trash_reason: null,
    archived_at: null,
  };
  // A named id whose purged item is still waiting for its app to drop the content: ask the app now, so an offline
  // item put back under its own id is not kept waiting for the cron. insertItem refuses while the tombstone stands.
  if (body.id !== undefined && (await isPurging(env, row.id)))
    await drainTombstonesSoon(env, [row.id]);
  try {
    await insertItem(
      env,
      row,
      createdDetail(row.source, agent),
      body.synced === true ? 'synced' : 'created',
      person.id,
    );
  } catch (err) {
    if (err instanceof ItemPurgingError) return conflict('item_purging');
    if (String(err).includes('UNIQUE')) return conflict('item_exists');
    throw err;
  }
  touchItem(ctx.drive, row);
  const access = memberAccess(row, person);
  const grant = await mintGrant(env, {
    app: row.app,
    sub: person.id,
    itemId: row.id,
    level: 'edit',
    tabId: null,
    ownerId: row.owner_id,
    teamId: row.team_id,
  });
  console.info('[index] created', {
    app: row.app,
    team: row.team_id !== null,
    filed: !('folderId' in body) && folderId !== null ? 'default' : 'given',
  });
  return json({ item: await itemFor(env, person, row, access), grant }, { status: 201 });
}

/** A `created` event's detail: what made it, when not a person, and the agent that made it, when one did. Null
 *  when there is nothing to say. */
function createdDetail(
  source: ItemSource | null,
  agent: ItemAgent | null,
): Record<string, string | null> | null {
  const detail: Record<string, string | null> = {
    ...(source && source !== 'person' ? { source } : {}),
    ...(agent ? { agent: agent.name, via: agent.via } : {}),
  };
  return Object.keys(detail).length > 0 ? detail : null;
}

/** An id whose purged item's content its app has not dropped yet (a `purge_tombstones` row): no item is made under
 *  it. The app keeps content by item id and serves it to whoever the index says may read the item, so a new row
 *  would hand the purged item's content to whoever made it, and the pending purge would then wipe what they saved. */
export class ItemPurgingError extends Error {
  constructor() {
    super('item_purging');
  }
}

/** A file whose name another took in its folder as it was made (files/make.ts tries the next). */
export class FileNameTakenError extends Error {
  constructor() {
    super('file_name_taken');
  }
}

const isPurging = async (env: Env, id: string): Promise<boolean> =>
  (await env.INDEX_DB.prepare('SELECT 1 FROM purge_tombstones WHERE item_id = ?')
    .bind(id)
    .first()) !== null;

// The row, and its `created` event (`synced` for an offline item put back) in the same batch. The migration's
// handoff makes its items with it too (migration-handoff.ts). The row is made only when its id has no tombstone, in
// the insert itself, so a purge landing at the same moment cannot slip a row in (ItemPurgingError); the event reads
// the row, so none is written without it. Its folder is looked up in the insert too: one that left for another space
// since it was read files the row at the top of its own space instead, and `row` says so.
export async function insertItem(
  env: Env,
  row: ItemRow,
  detail: Record<string, string | null> | null = null,
  type: 'created' | 'synced' = 'created',
  // Who made it: its owner, but for one made in someone else's My Work.
  actorId: string = row.owner_id,
): Promise<void> {
  const file = row.kind === FILE_KIND;
  const db = env.INDEX_DB;
  const insert = db
    .prepare(
      `INSERT INTO items (id, app, kind, owner_id, team_id, scope, folder_id, title, source, intent, summary,
       created_at, updated_at, made_by) SELECT ?, ?, ?, ?, ?, ?, ${FOLDER_IN}, ?, ?, ?, ?, ?, ?, ?
       WHERE NOT EXISTS (SELECT 1 FROM purge_tombstones WHERE item_id = ?)
       ${file ? `AND NOT ${NAME_TAKEN('?', '?', FOLDER_IN, '?')}` : ''}
       RETURNING folder_id`,
    )
    .bind(
      row.id,
      row.app,
      row.kind,
      row.owner_id,
      row.team_id,
      row.scope,
      row.folder_id,
      row.scope,
      row.title,
      row.source,
      row.intent,
      row.summary,
      row.created_at,
      row.updated_at,
      // Kept for as long as the file is, where the row's owner is somebody else (makers.ts).
      row.team_id === null && actorId !== row.owner_id && isAccount(actorId) ? actorId : null,
      row.id,
      // A file's name is its own in its folder (files/free-name.ts): asked in the insert, so two at once can't share one.
      ...(file ? [row.scope, row.folder_id, row.scope, row.title, row.id] : []),
    );
  const [made] = await db.batch<{ folder_id: string | null }>([
    insert,
    ...eventStatements(db, {
      itemId: row.id,
      type,
      actorId,
      detail,
      at: row.created_at,
    }),
    // Converted between the read of its place and this write: it takes the new form with the rest.
    settleOwnSpace(db, 'items', [row.id]),
  ]);
  const placed = made?.results[0];
  if (!placed) {
    if (file && !(await isPurging(env, row.id))) throw new FileNameTakenError();
    throw new ItemPurgingError();
  }
  row.folder_id = placed.folder_id;
}

// /items/:id and below.
