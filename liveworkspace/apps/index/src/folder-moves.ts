// A folder's move to another space (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Moving a folder to
// another space"): the folder, its subfolders and every live file in them, each file moved by the same rules as one
// moved on its own (item-moves.ts).
//
// Nothing is ever half moved. The whole folder is read and checked first (`readTree`, `blockedIn`), then written as one
// D1 batch, which is one transaction. Its first statement checks that the folder still holds exactly what was read
// (`stillThere`) and fails the batch when it doesn't, so a file added, taken out or trashed meanwhile, or somebody else's
// move, is read again rather than left behind. A Worker stopped part way leaves nothing written.
//
// Undo is the same move back, for the person who made it: the move's id is in each file's `moved` event, with whose the
// file was. A file that came into the folder since refuses it, since it never was in the other space.

import {
  isPrivateFile,
  FOLDER_MOVE_BLOCKED_MAX,
  FOLDER_MOVE_FILES_MAX,
  FOLDER_MOVE_FOLDERS_MAX,
  FOLDER_MOVE_NAMES_MAX,
  FOLDER_MOVE_UNDO_MS,
  type FolderMoveBlock,
  type FolderMovePeople,
  type FolderMovePlan,
} from '@liveworkspace/index-client';
import {
  accountsPeopleNames,
  accountsSpaceMembers,
  type PeopleNames,
  type SpaceMembers,
} from './accounts-access';
import { ownSpaceOf, type Person } from './auth';
import { bytesToBase64Url, isId } from './codec';
import { communitySpacesNow } from './community-spaces';
import type { PersonContext } from './context';
import { touchItem } from './drive';
import type { Env } from './env';
import { bulkEventStatements, eventId, type BulkEvent } from './events';
import { getFolderRow, toFolder, type FolderRow } from './folders';
import { badRequest, conflict, json, notFound } from './http';
import {
  afterMovedToTeam,
  makerAfterMove,
  mayMoveBetween,
  movedItemStatements,
  placedAfterMove,
} from './item-moves';
import { MADE_BY_BACK, MADE_BY_HELD, MADE_BY_LEFT } from './makers';
import { spaceSeenBy } from './my-work';
import { handToMakers, haveOwnSpace, placeOf, settleOwnSpace, type Place } from './own-spaces';
import { tellPictures } from './picture-moves';
import { directAccess, LIVE_LINK, type ItemRow } from './rows';
import { tellMoved } from './standing';
import { bulkItemAuditStatement } from './team-audit';

// A folder changed under a move is read again this many times before the move is refused.
const TRIES = 3;
// Rows a statement carries as JSON, well inside D1's 2 MB a value.
const CHUNK = 1_000;

type FileRow = Pick<
  ItemRow,
  'id' | 'app' | 'title' | 'owner_id' | 'team_id' | 'archived_at' | 'folder_id'
>;
type Tree = { folders: FolderRow[]; files: FileRow[]; tooLarge: boolean };

// The folder `?1` and everything under it.
const UNDER = `WITH RECURSIVE under(id) AS (
  SELECT id FROM folders WHERE id = ?1
  UNION SELECT f.id FROM folders f JOIN under u ON f.parent_id = u.id)`;

/** The folder, its subfolders and their live files, as they are now; `tooLarge` past what one move holds. */
async function readTree(env: Env, root: FolderRow): Promise<Tree> {
  const db = env.INDEX_DB;
  const [folders, files] = await db.batch([
    db
      .prepare(
        `${UNDER} SELECT f.* FROM under u JOIN folders f ON f.id = u.id WHERE f.scope = ?2 LIMIT ?3`,
      )
      .bind(root.id, root.scope, FOLDER_MOVE_FOLDERS_MAX + 2),
    db
      .prepare(
        `${UNDER} SELECT i.id, i.app, i.title, i.owner_id, i.team_id, i.archived_at, i.folder_id
         FROM under u CROSS JOIN items i ON i.folder_id = u.id
         WHERE i.scope = ?2 AND i.trashed_at IS NULL LIMIT ?3`,
      )
      .bind(root.id, root.scope, FOLDER_MOVE_FILES_MAX + 1),
  ]);
  const tree = { folders: folders!.results as FolderRow[], files: files!.results as FileRow[] };
  return {
    ...tree,
    tooLarge:
      tree.folders.length - 1 > FOLDER_MOVE_FOLDERS_MAX ||
      tree.files.length > FOLDER_MOVE_FILES_MAX,
  };
}

/** The files the person may not move, by the rules one file is held to (access.ts loadItem): an app acting for them
 *  reaches its own files only, and each must be theirs or in a space they are in. */
function blockedIn(files: readonly FileRow[], person: Person): FolderMoveBlock[] {
  return files.flatMap((f) => {
    const reason =
      person.app && person.app !== f.app
        ? ('other_app' as const)
        : directAccess(f, person)
          ? null
          : ('no_access' as const);
    return reason ? [{ id: f.id, app: f.app, title: f.title, reason }] : [];
  });
}

/** What the folder holds, in one short word: another file or subfolder in it, or one gone, and it differs. */
async function versionOf(tree: Tree): Promise<string> {
  const ids = [...tree.folders.map((f) => f.id), ...tree.files.map((f) => f.id)].sort();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ids.join(' ')));
  return bytesToBase64Url(digest).slice(0, 22);
}

type From = { space: string | null };
/** The space a folder is in, as the person names it: null for their own My Work. */
const fromOf = (folder: FolderRow, person: Person): From => ({
  space: spaceSeenBy(folder, person),
});
const targetOf = (person: Person, teamId: string | null) =>
  teamId === ownSpaceOf(person) ? null : teamId;

/** Whether naming this team moves the folder to another space. */
export const changesSpace = (folder: FolderRow, person: Person, teamId: string | null): boolean =>
  targetOf(person, teamId) !== fromOf(folder, person).space;

/** Everyone who opens what is in a space, as accounts says now; null while it can't. */
async function peopleIn(
  members: SpaceMembers,
  person: Person,
  space: string | null,
): Promise<Set<string> | null> {
  const answer = await members(person.id, { team: space ?? ownSpaceOf(person) });
  // A My Work shared with nobody is its owner's alone.
  if (answer === 'not_found') return space === null ? new Set([person.id]) : null;
  return answer && new Set([person.id, ...answer.teams.flatMap((t) => t.members)]);
}

async function named(names: PeopleNames, ids: readonly string[]): Promise<FolderMovePeople> {
  const known = ids.length > 0 ? await names(ids.slice(0, FOLDER_MOVE_NAMES_MAX)) : null;
  return { count: ids.length, names: known ? [...known.values()] : [] };
}

/** `GET /folders/:id/move?team=<id or personal>`: what the move would do, before the person agrees to it. */
export async function planFolderMove(
  ctx: PersonContext,
  folder: FolderRow,
  members: SpaceMembers = accountsSpaceMembers(ctx.env),
  names: PeopleNames = accountsPeopleNames(ctx.env),
): Promise<Response> {
  const { env, person, url } = ctx;
  const team = url.searchParams.get('team');
  if (team !== 'personal' && !isId(team)) return badRequest('invalid_team');
  const { space: from } = fromOf(folder, person);
  const to = targetOf(person, team === 'personal' ? null : team);
  if (from === to) return badRequest('invalid_team');
  const refused = await mayMoveBetween(env, person, from, to);
  if (refused) return refused;

  const tree = await readTree(env, folder);
  const db = env.INDEX_DB;
  // A Community post follows its file (007-community/community.md "Where the file is now"): it stops showing only in a
  // team whose organisation has publishing off.
  const into = (await placeOf(env, person, to)).teamId;
  const shut = !!into && (await communitySpacesNow(env, [into]))?.get(into)?.off === true;
  const [before, after, version, counts] = await Promise.all([
    peopleIn(members, person, from),
    peopleIn(members, person, to),
    versionOf(tree),
    db.batch<{ n: number }>([
      db
        .prepare(
          `${UNDER} SELECT COUNT(*) AS n FROM under u CROSS JOIN items i ON i.folder_id = u.id
           WHERE i.scope = ?2 AND i.trashed_at IS NOT NULL`,
        )
        .bind(folder.id, folder.scope),
      db
        .prepare(
          `SELECT COUNT(DISTINCT s.item_id) AS n FROM json_each(?) m JOIN share_links s ON s.item_id = m.value
           WHERE s.public = 0 AND ${LIVE_LINK('s')}`,
        )
        .bind(JSON.stringify(tree.files.map((f) => f.id)), Date.now()),
      db
        .prepare(
          `SELECT COUNT(DISTINCT s.item_id) AS n FROM json_each(?) m JOIN share_links s ON s.item_id = m.value
           WHERE s.public = 1`,
        )
        .bind(JSON.stringify(shut ? tree.files.map((f) => f.id) : [])),
    ]),
  ]);
  const only = (a: Set<string>, b: Set<string>) => [...a].filter((id) => !b.has(id)).sort();
  const [gains, loses] =
    before && after
      ? await Promise.all([named(names, only(after, before)), named(names, only(before, after))])
      : [null, null];
  const blocked = blockedIn(tree.files, person);
  const plan: FolderMovePlan = {
    files: Math.min(tree.files.length, FOLDER_MOVE_FILES_MAX),
    folders: Math.min(tree.folders.length - 1, FOLDER_MOVE_FOLDERS_MAX),
    trashed: counts[0]!.results[0]!.n,
    tooLarge: tree.tooLarge,
    blocked: blocked.slice(0, FOLDER_MOVE_BLOCKED_MAX),
    blockedCount: blocked.length,
    gains,
    loses,
    linked: counts[1]!.results[0]!.n,
    posts: counts[2]!.results[0]!.n,
    people: tree.files.filter((f) => isPrivateFile(f.app)).length,
    version,
  };
  return json({ plan });
}

// The batch's first statement: the folder, everything under it and the folder it goes to are as they were read. When
// they aren't, `json()` of a word that is no JSON fails it, and with it the whole transaction.
const CHANGED = 'malformed JSON';
const stillThere = (
  db: D1Database,
  root: FolderRow,
  tree: Tree,
  place: Place,
  parentId: string | null,
): D1PreparedStatement =>
  db
    .prepare(
      `${UNDER}, held(id) AS (
         SELECT i.id FROM under u CROSS JOIN items i ON i.folder_id = u.id
         WHERE i.scope = ?2 AND i.trashed_at IS NULL)
       SELECT json(CASE WHEN
         EXISTS (SELECT 1 FROM folders WHERE id = ?1 AND scope = ?2)
         AND (?5 IS NULL OR EXISTS (SELECT 1 FROM folders WHERE id = ?5 AND scope = ?6))
         AND (SELECT COUNT(*) FROM under) = json_array_length(?3)
         AND NOT EXISTS (SELECT 1 FROM under WHERE id NOT IN (SELECT value FROM json_each(?3)))
         AND (SELECT COUNT(*) FROM held) = json_array_length(?4)
         AND NOT EXISTS (SELECT 1 FROM held WHERE id NOT IN (SELECT value FROM json_each(?4)))
       THEN '1' ELSE 'changed' END) AS ok`,
    )
    .bind(
      root.id,
      root.scope,
      JSON.stringify(tree.folders.map((f) => f.id)),
      JSON.stringify(tree.files.map((f) => f.id)),
      parentId,
      place.scope,
    );

function chunks<T>(all: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < all.length; i += CHUNK) out.push(all.slice(i, i + CHUNK));
  return out;
}

// Puts rows in their new space, each its new owner's: `table` is `items` or `folders`. A file's `madeBy` is who made it where
// its owner doesn't say so (makers.ts); undefined for one put back where it was, which keeps what it said there. `mover`:
// who moves them, who into their own space (`own`) keeps the maker of what they took out of it.
const placeRows = (
  db: D1Database,
  table: 'items' | 'folders',
  rows: readonly { id: string; ownerId: string; madeBy?: string | null }[],
  place: Place,
  mover: string,
  own: boolean,
): D1PreparedStatement[] =>
  chunks(rows).map((some) => {
    const writes = table === 'items' && some[0]!.madeBy !== undefined;
    const back = writes && own;
    const madeBy = back
      ? MADE_BY_BACK('?4')
      : place.teamId !== null
        ? MADE_BY_LEFT
        : MADE_BY_HELD("json_extract(m.value, '$[2]')");
    return db
      .prepare(
        `UPDATE ${table} SET ${writes ? `made_by = ${madeBy},` : ''} owner_id = json_extract(m.value, '$[1]'), team_id = ?2, scope = ?3
         FROM json_each(?1) m WHERE ${table}.id = json_extract(m.value, '$[0]')`,
      )
      .bind(
        JSON.stringify(some.map((r) => [r.id, r.ownerId, r.madeBy ?? null])),
        place.teamId,
        place.scope,
        ...(back ? [mover] : []),
      );
  });

/** Whose each file was before the move `moveId`, which `person` made out of the space `to` within the hour; null when a
 *  file in the folder did not come with it. */
async function ownersBefore(
  env: Env,
  files: readonly FileRow[],
  person: Person,
  moveId: string,
  place: Place,
  now: number,
): Promise<Map<string, string> | null> {
  if (files.length === 0) return new Map();
  const { results } = await env.INDEX_DB.prepare(
    `SELECT e.item_id AS id, json_extract(e.detail, '$.fromOwnerId') AS owner
     FROM json_each(?1) m CROSS JOIN events e ON e.item_id = m.value
     WHERE e.type = 'moved' AND e.actor_id = ?2 AND e.occurred_at > ?3
       AND json_extract(e.detail, '$.moveId') = ?4 AND json_extract(e.detail, '$.fromTeamId') IS ?5`,
  )
    .bind(
      JSON.stringify(files.map((f) => f.id)),
      person.id,
      now - FOLDER_MOVE_UNDO_MS,
      moveId,
      place.teamId,
    )
    .all<{ id: string; owner: string | null }>();
  const owners = new Map(results.map((r) => [r.id, r.owner]));
  if (files.some((f) => !owners.has(f.id))) return null;
  // Into a My Work, everything is its owner's, whoever the event names.
  return new Map(
    files.map((f) => [
      f.id,
      place.teamId === null ? place.ownerId : (owners.get(f.id) ?? f.owner_id),
    ]),
  );
}

export type FolderMoveInput = {
  teamId: string | null;
  parentId: string | null;
  name?: string;
  // The plan the person agreed to, and the move this one undoes.
  expect?: string;
  undo?: string;
};

/** Moves `root` and everything in it to another space, whole or not at all. */
export async function moveFolder(
  ctx: PersonContext,
  first: FolderRow,
  input: FolderMoveInput,
): Promise<Response> {
  const { env, person } = ctx;
  const db = env.INDEX_DB;
  const to = targetOf(person, input.teamId);
  const refused = await mayMoveBetween(env, person, fromOf(first, person).space, to);
  if (refused) return refused;
  if (to === null) await haveOwnSpace(env, person);
  let place = await placeOf(env, person, to);
  const moveId = crypto.randomUUID();

  let root = first;
  for (let i = 0; i < TRIES; i++) {
    if (i > 0) {
      const again = await getFolderRow(env, first.id);
      if (!again) return notFound();
      // Somebody else moved it to another space meanwhile: what this move was checked for is gone.
      if (again.scope !== first.scope) return conflict('folder_changed');
      root = again;
      // Its new space may have been converted meanwhile.
      place = await placeOf(env, person, to);
    }
    if (input.parentId) {
      const parent = await getFolderRow(env, input.parentId);
      if (!parent || parent.scope !== place.scope) return notFound('folder_not_found');
    }
    const tree = await readTree(env, root);
    if (tree.folders.length === 0) continue;
    if (tree.tooLarge) return conflict('folder_too_large');
    if (input.expect !== undefined && input.expect !== (await versionOf(tree)))
      return conflict('folder_changed');
    const blocked = blockedIn(tree.files, person);
    if (blocked.length > 0) {
      return json(
        {
          error: 'folder_blocked',
          blocked: blocked.slice(0, FOLDER_MOVE_BLOCKED_MAX),
          blockedCount: blocked.length,
        },
        { status: 409 },
      );
    }

    const now = Date.now();
    const before = input.undo
      ? await ownersBefore(env, tree.files, person, input.undo, place, now)
      : null;
    if (input.undo && !before) return conflict('folder_changed');
    const moved = tree.files.map((f) => ({
      id: f.id,
      fromOwnerId: f.owner_id,
      ownerId: before?.get(f.id) ?? placedAfterMove(person.id, f, place, to === null).ownerId,
      madeBy: before ? undefined : makerAfterMove(person.id, f, place),
    }));
    const folderNames = new Map(tree.folders.map((f) => [f.id, f.name]));
    if (input.name !== undefined) folderNames.set(root.id, input.name);
    const events = tree.files.map((f, n): BulkEvent => {
      const { fromOwnerId, ownerId } = moved[n]!;
      return {
        id: eventId(now),
        app: f.app,
        itemId: f.id,
        type: 'moved',
        actorId: person.id,
        title: f.title,
        detail: {
          folderName: folderNames.get(f.folder_id!) ?? null,
          teamId: place.teamId,
          fromTeamId: root.team_id,
          moveId,
          ...(ownerId !== fromOwnerId ? { fromOwnerId } : {}),
        },
        at: now,
      };
    });
    const folderRows = tree.folders.map((f) => ({
      id: f.id,
      ownerId: placedAfterMove(person.id, f, place, to === null).ownerId,
    }));
    const folderIds = JSON.stringify(folderRows.map((f) => f.id));
    try {
      await db.batch([
        stillThere(db, root, tree, place, input.parentId),
        ...placeRows(db, 'folders', folderRows, place, person.id, to === null),
        ...placeRows(db, 'items', moved, place, person.id, to === null),
        db
          .prepare(
            'UPDATE folders SET parent_id = ?, name = COALESCE(?, name), updated_at = ? WHERE id = ?',
          )
          .bind(input.parentId, input.name ?? null, now, root.id),
        // Filed here from some other space: it stays in its own, at the top, rather than in a folder it can't be seen
        // in. What is in the Trash keeps its place, for a restore once the folder is back (item-routes.ts).
        db
          .prepare(
            `UPDATE items SET folder_id = NULL WHERE folder_id IN (SELECT value FROM json_each(?))
             AND scope <> ? AND trashed_at IS NULL`,
          )
          .bind(folderIds, place.scope),
        ...chunks(events).flatMap((some) => [
          ...bulkEventStatements(db, some),
          ...bulkItemAuditStatement(
            db,
            some.map((e) => e.id),
            [root.team_id, place.teamId],
          ),
        ]),
        ...(moved.length > 0 ? movedItemStatements(db, moved, root.team_id, place.teamId) : []),
        // Into a space converted since `place` was read (own-spaces.ts): the folder and its files together.
        settleOwnSpace(db, 'folders', folderIds),
        settleOwnSpace(
          db,
          'items',
          moved.map((m) => m.id),
        ),
        // Back in its owner's own space: whoever made each has it there. An Undo put back whose each was.
        ...(to === null && !before
          ? [
              handToMakers(
                db,
                moved.map((f) => f.id),
              ),
            ]
          : []),
      ]);
    } catch (err) {
      if (String(err).includes(CHANGED)) continue;
      throw err;
    }

    const ids = moved.map((m) => m.id);
    if (place.teamId && ids.length > 0) afterMovedToTeam(env, ctx.waitUntil, ids, place.teamId);
    if (ids.length > 0) ctx.waitUntil(tellPictures(env));
    const into = { owner_id: place.ownerId, team_id: place.teamId };
    tellMoved(
      env,
      ctx.waitUntil,
      tree.files.map((f) => ({ id: f.id, app: f.app, from: f, to: into })),
      now,
    );
    // Both sides' Drive mirrors, the files named: a move leaves their updatedAt alone.
    touchItem(ctx.drive, root);
    touchItem(ctx.drive, into);
    for (const id of ids) {
      touchItem(ctx.drive, root, id);
      touchItem(ctx.drive, into, id);
    }
    const stored = await getFolderRow(env, root.id);
    if (!stored) return notFound();
    return json({
      folder: toFolder(stored, person),
      moved: { id: moveId, files: moved.length, folders: tree.folders.length - 1 },
    });
  }
  return conflict('folder_changed');
}

/** A folder PATCH's fields for a move to another space, or the refusal. */
export function readFolderMove(
  body: Record<string, unknown>,
): Pick<FolderMoveInput, 'expect' | 'undo'> | Response {
  for (const key of ['expect', 'undo'] as const)
    if (body[key] !== undefined && !isId(body[key])) return badRequest();
  return { expect: body.expect as string | undefined, undo: body.undo as string | undefined };
}
