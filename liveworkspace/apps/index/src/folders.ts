// Folders (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Folders and defaults"): one tree
// per person and one per team, holding items from any app. A folder's parent is always in its own scope.
// Deleting one moves its folders and items up a level.

import { inTeamNow, reachesFolder } from './fresh-teams';
import { FILE_KIND, FOLDER_NAME_MAX, TITLE_MAX, type Folder } from '@liveworkspace/index-client';
import { settleFileNames } from './files/free-name';
import { truncateName } from '@liveworkspace/model-core/names';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { ownLiveScopes, scopesOf, spaceScopes, type Person } from './auth';
import { decodeCursor, encodeCursor, isId, parseLimit } from './codec';
import type { PersonContext } from './context';
import { touchItem } from './drive';
import { spaceSeenBy } from './my-work';
import { haveOwnSpace, placeOf, settleOwnSpace } from './own-spaces';
import type { Env } from './env';
import { handleFolderPreviews } from './folder-previews';
import { changesSpace, moveFolder, planFolderMove, readFolderMove } from './folder-moves';
import { badRequest, conflict, forbidden, json, noContent, notFound, readObject } from './http';

export type FolderRow = {
  id: string;
  name: string;
  parent_id: string | null;
  owner_id: string;
  team_id: string | null;
  scope: string;
  created_at: number;
  updated_at: number;
};

/** A folder as a write files into it: `?` its id, `?` the scope it was read in, null once it has left that space
 *  (folder-moves.ts) or gone, so nothing is ever filed in another space's folder. */
export const FOLDER_IN = '(SELECT id FROM folders WHERE id = ? AND scope = ?)';
/** The same as a condition on the write. */
export const FOLDER_THERE = 'EXISTS (SELECT 1 FROM folders WHERE id = ? AND scope = ?)';

export const toFolder = (row: FolderRow, person: Person): Folder => ({
  id: row.id,
  name: row.name,
  parentId: row.parent_id,
  teamId: spaceSeenBy(row, person),
  ownerId: row.owner_id,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export async function getFolderRow(env: Env, id: string): Promise<FolderRow | null> {
  return env.INDEX_DB.prepare('SELECT * FROM folders WHERE id = ?').bind(id).first<FolderRow>();
}

// A folder the person can file into: their own, or a team's they are in.
export async function reachableFolder(
  env: Env,
  person: Person,
  id: string,
): Promise<FolderRow | null> {
  const row = await getFolderRow(env, id);
  return row && (await reachesFolder(env, person, row)) ? row : null;
}

// The `team` filter as scopes: a joined team's, `personal`, or (absent) every one the person has. A
// team they have not joined is refused.
export async function teamFilter(
  env: Env,
  person: Person,
  team: string | null,
): Promise<string[] | Response | undefined> {
  if (team === null || team === '') return undefined;
  if (team === 'personal') return ownLiveScopes(person);
  if (!(await inTeamNow(env, person, team))) return forbidden('not_team_member');
  return spaceScopes(team);
}

function readName(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  return name.length > 0 && name.length <= max ? name : null;
}

// An item's title as the apps keep it (model-core's `truncateName`, the one name cap, 60 characters): a longer
// one is shortened rather than refused, so the editor's header and the Explorer show the same name. Only a
// new or changed title is cut: the title the item already has comes back as it is, so an echo of a name
// stored before the cap is never rewritten. The input is bounded by TITLE_MAX first, so a huge body costs
// no more than a long one.
export function readTitle(value: unknown, stored: string | null = null): string | null {
  if (typeof value !== 'string') return null;
  if (stored !== null && value === stored) return stored;
  const title = truncateName(cutText(value, TITLE_MAX));
  return title.length > 0 ? title : null;
}

export async function handleFolders(ctx: PersonContext): Promise<Response> {
  const { request, env, url, segments, person } = ctx;
  const method = request.method;

  if (segments.length === 1) {
    if (method === 'GET') {
      // A space's Drive sync reads that space's tree alone, whatever the query names.
      const scopes = person.driveSpace
        ? spaceScopes(person.driveSpace)
        : await teamFilter(env, person, url.searchParams.get('team'));
      if (scopes instanceof Response) return scopes;
      const limit = parseLimit(url.searchParams.get('limit'), 200);
      const cursor = decodeCursor(url.searchParams.get('cursor'));
      if (limit === null || cursor === null) return badRequest('invalid_query');
      const { results } = await env.INDEX_DB.prepare(
        `SELECT * FROM folders WHERE scope IN (SELECT value FROM json_each(?))
         ${cursor ? 'AND (created_at, id) > (?, ?)' : ''}
         ORDER BY created_at, id LIMIT ?`,
      )
        .bind(
          JSON.stringify(scopes ?? scopesOf(person)),
          ...(cursor ? [cursor.at, cursor.id] : []),
          limit + 1,
        )
        .all<FolderRow>();
      const more = results.length > limit;
      const page = more ? results.slice(0, limit) : results;
      const last = page[page.length - 1];
      return json({
        folders: page.map((row) => toFolder(row, person)),
        nextCursor: more && last ? encodeCursor({ at: last.created_at, id: last.id }) : null,
      });
    }
    if (method === 'POST') return createFolder(ctx);
  }

  if (segments.length === 2 && segments[1] === 'previews' && method === 'GET') {
    return handleFolderPreviews(ctx);
  }

  if (segments.length === 3 && isId(segments[1]) && segments[2] === 'move' && method === 'GET') {
    const folder = await reachableFolder(env, person, segments[1]);
    return folder ? planFolderMove(ctx, folder) : notFound();
  }

  if (segments.length === 2 && isId(segments[1])) {
    const folder = await reachableFolder(env, person, segments[1]);
    if (!folder) return notFound();
    if (method === 'PATCH') return updateFolder(ctx, folder);
    if (method === 'DELETE') {
      const db = env.INDEX_DB;
      // Up to the folder it is in as the batch runs, and only while it is in the space it was read in.
      const up = '(SELECT parent_id FROM folders WHERE id = ?1)';
      const here = 'EXISTS (SELECT 1 FROM folders WHERE id = ?1 AND scope = ?2)';
      const [files, , , gone] = await db.batch<{ id: string }>([
        db
          .prepare(
            `SELECT id FROM items WHERE folder_id = ?1 AND kind = '${FILE_KIND}' AND trashed_at IS NULL`,
          )
          .bind(folder.id),
        db
          .prepare(`UPDATE folders SET parent_id = ${up} WHERE parent_id = ?1 AND ${here}`)
          .bind(folder.id, folder.scope),
        db
          .prepare(`UPDATE items SET folder_id = ${up} WHERE folder_id = ?1 AND ${here}`)
          .bind(folder.id, folder.scope),
        db
          .prepare('DELETE FROM folders WHERE id = ?1 AND scope = ?2')
          .bind(folder.id, folder.scope),
      ]);
      // Moved to another space, or deleted, since the read.
      if (gone!.meta.changes === 0) return notFound();
      // Those already where it was keep their names.
      await settleFileNames(
        env,
        files!.results.map((f) => f.id),
      );
      touchItem(ctx.drive, folder);
      return noContent();
    }
  }
  return notFound();
}

async function createFolder(ctx: PersonContext): Promise<Response> {
  const { request, env, person } = ctx;
  const body = await readObject(request);
  if (!body) return badRequest();
  const name = readName(body.name, FOLDER_NAME_MAX);
  if (!name) return badRequest('invalid_name');
  if (body.id !== undefined && !isId(body.id)) return badRequest('invalid_folder');
  if (body.teamId != null && !isId(body.teamId)) return badRequest('invalid_team');
  const teamId = (body.teamId as string | null | undefined) ?? null;
  if (teamId && !(await inTeamNow(env, person, teamId))) return forbidden('not_team_member');
  if (teamId === null) await haveOwnSpace(env, person);
  const place = await placeOf(env, person, teamId);
  let parentId: string | null = null;
  if (body.parentId != null) {
    if (!isId(body.parentId)) return badRequest('invalid_folder');
    const parent = await getFolderRow(env, body.parentId);
    if (!parent || parent.scope !== place.scope) return notFound('folder_not_found');
    parentId = parent.id;
  }
  const now = Date.now();
  const row: FolderRow = {
    id: (body.id as string | undefined) ?? crypto.randomUUID(),
    name,
    parent_id: parentId,
    owner_id: place.ownerId,
    team_id: place.teamId,
    scope: place.scope,
    created_at: now,
    updated_at: now,
  };
  try {
    const db = env.INDEX_DB;
    const [made] = await db.batch([
      db
        .prepare(
          `INSERT INTO folders (id, name, parent_id, owner_id, team_id, scope, created_at, updated_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7
       WHERE ?3 IS NULL OR EXISTS (SELECT 1 FROM folders WHERE id = ?3 AND scope = ?6)`,
        )
        .bind(row.id, row.name, row.parent_id, row.owner_id, row.team_id, row.scope, now),
      settleOwnSpace(db, 'folders', [row.id]),
    ]);
    // The folder it was for left for another space, or went, since it was read.
    if (made!.meta.changes === 0) return notFound('folder_not_found');
  } catch (err) {
    // An id already taken: a retried create, or a client reusing one.
    if (String(err).includes('UNIQUE')) return conflict('folder_exists');
    throw err;
  }
  touchItem(ctx.drive, row);
  return json({ folder: toFolder(row, person) }, { status: 201 });
}

async function updateFolder(ctx: PersonContext, folder: FolderRow): Promise<Response> {
  const { request, env } = ctx;
  const body = await readObject(request);
  if (!body) return badRequest();
  // Check the whole body before writing any of it.
  let name: string | undefined;
  if (body.name !== undefined) {
    const read = readName(body.name, FOLDER_NAME_MAX);
    if (!read) return badRequest('invalid_name');
    name = read;
  }
  if (body.teamId != null && !isId(body.teamId)) return badRequest('invalid_team');
  const teamId = body.teamId as string | null | undefined;
  // Another space: the folder goes there with everything in it (folder-moves.ts). Naming the space it is already in
  // is a move inside it, so a move sent again after its answer was lost changes nothing.
  if (teamId !== undefined && changesSpace(folder, ctx.person, teamId)) {
    if (body.parentId != null && !isId(body.parentId)) return badRequest('invalid_folder');
    const move = readFolderMove(body);
    if (move instanceof Response) return move;
    const parentId = (body.parentId as string | null | undefined) ?? null;
    return moveFolder(ctx, folder, { ...move, teamId, parentId, name });
  }
  let parentId: string | null | undefined;
  if (body.parentId !== undefined) {
    if (body.parentId === null) parentId = null;
    else {
      if (!isId(body.parentId)) return badRequest('invalid_folder');
      const parent = await getFolderRow(env, body.parentId);
      if (!parent || parent.scope !== folder.scope) return notFound('folder_not_found');
      parentId = parent.id;
    }
  }
  const now = Date.now();
  if (parentId !== undefined) {
    // The cycle check is inside the move's own UPDATE, so two crossing moves can't both pass it.
    const res = await env.INDEX_DB.prepare(
      `UPDATE folders SET parent_id = ?, updated_at = ? WHERE id = ? AND scope = ?
         AND (? IS NULL OR ${FOLDER_THERE}) AND NOT EXISTS (
         WITH RECURSIVE up(id) AS (
           SELECT ? UNION SELECT f.parent_id FROM folders f JOIN up ON f.id = up.id WHERE f.parent_id IS NOT NULL
         ) SELECT 1 FROM up WHERE id = ?)`,
    )
      .bind(
        parentId,
        now,
        folder.id,
        folder.scope,
        parentId,
        parentId,
        folder.scope,
        parentId,
        folder.id,
      )
      .run();
    if (res.meta.changes === 0) {
      // Deleted since it was read, it or the folder it was for in another space now, or a move under itself.
      const after = await getFolderRow(env, folder.id);
      if (!after) return notFound();
      if (after.scope !== folder.scope) return conflict('folder_changed');
      const parent = parentId ? await getFolderRow(env, parentId) : null;
      if (parentId && parent?.scope !== folder.scope) return notFound('folder_not_found');
      return conflict('cycle');
    }
  }
  if (name !== undefined) {
    await env.INDEX_DB.prepare('UPDATE folders SET name = ?, updated_at = ? WHERE id = ?')
      .bind(name, now, folder.id)
      .run();
  }
  const updated = await getFolderRow(env, folder.id);
  if (!updated) return notFound();
  if (name !== undefined || parentId !== undefined) touchItem(ctx.drive, folder);
  return json({ folder: toFolder(updated, ctx.person) });
}
