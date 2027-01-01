// A file becomes an item (liveworkspace/docs/specs/006-media/files.md "Uploading"). The media service asks twice: where a
// file would go, before it takes a byte, and, once it has every one of them, for the item. So no item is ever without its
// bytes, and bytes nothing came of are media's to clear.

import { cleanFileName, isFileGroup, readFileMeta, type FileSummary } from '@liveworkspace/files';
import { FILE_APP, FILE_KIND } from '@liveworkspace/index-client';
import { joinedMyWork, ownAccess } from '../access';
import { isMediaCaller, type Person } from '../auth';
import { isId } from '../codec';
import type { PersonContext } from '../context';
import { sendDriveSignals, touchItem, type DriveTouched } from '../drive';
import type { Env } from '../env';
import { inTeamNow } from '../fresh-teams';
import { badRequest, conflict, forbidden, json, notFound, readObject, unauthorized } from '../http';
import {
  askedPlace,
  FileNameTakenError,
  insertItem,
  itemFor,
  ItemPurgingError,
  optionalId,
} from '../items/create';
import { spaceIdOf } from '../my-work';
import { ownSpaceRow, placeOf } from '../own-spaces';
import { getItemRow, memberAccess, type ItemRow } from '../rows';
import { freeFileName } from './free-name';

/** `POST /files/place {teamId?, folderId?}`: whether the caller may put a file there, and the space whose storage it
 *  counts against. An account's alone: what a guest keeps has nobody to answer for it (files.md "Who may"). */
export async function placeFile(ctx: PersonContext): Promise<Response> {
  const { request, env, person } = ctx;
  if (request.method !== 'POST' || ctx.segments[1] !== 'place' || ctx.segments.length !== 2)
    return notFound();
  if (person.kind !== 'account') return forbidden('account_required');
  if (person.app || person.drive || person.export) return forbidden();
  const body = await readObject(request);
  if (!body) return badRequest();
  if (!optionalId(body.teamId)) return badRequest('invalid_team');
  if (!optionalId(body.folderId)) return badRequest('invalid_folder');
  if (body.teamId && !(await inTeamNow(env, person, body.teamId)))
    return forbidden('not_team_member');
  const placed = await askedPlace(env, person, body, null);
  if (placed instanceof Response) return placed;
  const { place, folderId } = placed;
  return json({
    personId: person.id,
    space: spaceIdOf({ owner_id: place.ownerId, team_id: place.teamId }),
    folderId,
  });
}

const readSummary = (value: unknown): FileSummary | null => {
  const v = value as Partial<FileSummary> | null | undefined;
  if (!v || typeof v.size !== 'number' || !Number.isSafeInteger(v.size) || v.size < 0) return null;
  if (!isFileGroup(v.group)) return null;
  return {
    size: v.size,
    group: v.group,
    ...readFileMeta(v),
    ...(typeof v.thumb === 'number' ? { thumb: v.thumb } : {}),
  };
};

/** An item's summary for a file: never empty of content, so the empty clean-up leaves one of no bytes alone. */
export const fileSummaryText = (file: FileSummary): string =>
  JSON.stringify({ hasContent: true, file });

const NAME_TRIES = 5;

/** Writes a file's row under the first name free in its folder. */
export async function insertFile(
  env: Env,
  row: ItemRow,
  actorId: string,
  detail: Record<string, string | null> | null = null,
): Promise<void> {
  const wanted = row.title;
  for (let i = 0; ; i++) {
    row.title = await freeFileName(env, wanted, {
      scope: row.scope,
      folderId: row.folder_id,
      id: row.id,
    });
    try {
      return await insertItem(env, row, detail, 'created', actorId);
    } catch (error) {
      if (!(error instanceof FileNameTakenError) || i === NAME_TRIES) throw error;
      // Its folder may have gone meanwhile, and the name be taken at the top, where the insert puts it then.
      if (row.folder_id !== null) {
        const folder = await env.INDEX_DB.prepare(
          'SELECT 1 FROM folders WHERE id = ? AND scope = ?',
        )
          .bind(row.folder_id, row.scope)
          .first();
        if (!folder) row.folder_id = null;
      }
    }
  }
}

/** `/internal/files` and `/internal/files/:id`, with the media service's key. */
export async function handleInternalFiles(
  request: Request,
  env: Env,
  segments: readonly string[],
  waitUntil: (promise: Promise<unknown>) => void,
): Promise<Response> {
  if (request.method !== 'POST') return notFound();
  if (!(await isMediaCaller(request, env))) return unauthorized();
  const body = await readObject(request);
  if (!body) return badRequest();
  if (segments.length === 2) return makeFile(env, body, waitUntil);
  const id = segments[2];
  if (segments.length !== 3 || !isId(id)) return notFound();
  // What was learnt of it since: a thumbnail made, its size in pixels, its pages.
  const file = readSummary(body.file);
  if (!file) return badRequest();
  const written = await env.INDEX_DB.prepare(
    `UPDATE items SET summary = json_set(summary, '$.file', json(?1)) WHERE id = ?2 AND kind = '${FILE_KIND}'`,
  )
    .bind(JSON.stringify(file), id)
    .run();
  return written.meta.changes > 0 ? json({ ok: true }) : notFound();
}

/** `POST /internal/files {id, personId, space, folderId, name, file}`: the item of a file media holds whole. Asked again
 *  for one that is there already (its answer was lost), it answers that one. */
async function makeFile(
  env: Env,
  body: Record<string, unknown>,
  waitUntil: (promise: Promise<unknown>) => void,
): Promise<Response> {
  const { id, personId, space, folderId } = body;
  const file = readSummary(body.file);
  if (!isId(id) || !isId(personId) || !personId.startsWith('user_') || !isId(space) || !file)
    return badRequest();
  if (!optionalId(folderId)) return badRequest('invalid_folder');
  const own = await ownSpaceRow(env, personId);
  const person: Person = {
    id: personId,
    kind: 'account',
    teams: [],
    files: true,
    ...(own ? { own: own.space_id } : {}),
  };
  const name = cleanFileName(body.name);
  const answer = async (row: ItemRow, status: number, access = memberAccess(row, person)) =>
    json(
      {
        item: await itemFor(env, person, row, access),
        renamed: row.title !== name,
      },
      { status },
    );
  // One that is there is told of only to somebody who may still open it: who sent it may have left its space since.
  const again = async (row: ItemRow) => {
    if (row.kind !== FILE_KIND) return conflict('item_exists');
    const access = (await ownAccess(env, row, person)) ?? (await joinedMyWork(env, row, person));
    return access ? answer(row, 200, access) : notFound();
  };
  const there = await getItemRow(env, id);
  if (there) return again(there);
  // Minutes may have gone by since the place was asked: they are in the space still, or nothing is put there.
  if (!(await inTeamNow(env, person, space))) return forbidden('not_team_member');
  const place = await placeOf(env, person, space);
  const now = Date.now();
  const row: ItemRow = {
    id,
    app: FILE_APP,
    kind: FILE_KIND,
    owner_id: place.ownerId,
    team_id: place.teamId,
    scope: place.scope,
    folder_id: folderId ?? null,
    title: name,
    source: null,
    intent: null,
    summary: fileSummaryText(file),
    created_at: now,
    updated_at: now,
    trashed_at: null,
    trash_reason: null,
    archived_at: null,
  };
  try {
    await insertFile(env, row, personId);
  } catch (error) {
    if (error instanceof ItemPurgingError) return conflict('item_purging');
    if (!String(error).includes('UNIQUE')) throw error;
    // The same upload's other try was first.
    const first = await getItemRow(env, id);
    return first ? again(first) : conflict('item_exists');
  }
  if (env.DRIVE) {
    const touched: DriveTouched = new Map();
    touchItem(touched, row);
    waitUntil(sendDriveSignals(env, touched));
  }
  console.info('[index] file made', { group: file.group, size: file.size });
  return answer(row, 201);
}
