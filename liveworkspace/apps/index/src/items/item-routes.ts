// One item's routes, /items/:id and below (items.ts): reading, renaming and moving, the Trash, copies and grants.

import { askNewOrganisation, movedCourseStatements, personalCourseStatement } from '../courses';
import { inTeamNow } from '../fresh-teams';
import { copyName } from '@liveworkspace/model-core/names';
import { loadItem } from '../access';
import { archiveItem, isArchived, archivedRefusal } from '../archive';
import { callApp } from '../app-calls';
import { archivedScope, scopeOf } from '../auth';
import { touchItem } from '../drive';
import type { RouteContext } from '../context';
import { readTitle, getFolderRow } from '../folders';
import { mintGrant } from '../grants';
import {
  notFound,
  json,
  readObject,
  badRequest,
  forbidden,
  noContent,
  fail,
  conflict,
} from '../http';
import { purgeRows, drainTombstonesSoon } from '../purge';
import { clearGoneConnections, settleSoon } from '../connection-trash';
import { myWorkId, placeOf, spaceIdOf } from '../my-work';
import { type ItemRow, type Access, getItemRow, memberAccess } from '../rows';
import { eventStatements } from '../events';
import { itemHistory } from '../history';
import { recordVisitorCopy, recordVisitorOpen } from '../visitors';
import { recordOpen } from './opens';
import { insertItem, itemFor, optionalId } from './create';
import { clientIpOf } from './shared';
import { tellStanding } from '../standing';
import { tellTitle } from '../item-title';
import { readAutomationTarget } from '../automation-steps';
import { keepMadeSpace } from '../item-call-sweep';
import { afterRestored, afterTrashed } from './trash';
import { trashDaysFor } from '../trash-retention';
import { TRASH_PURGE_AT_HEADER, trashPurgeDueAt } from '@liveworkspace/api-schema/trash';
import { DAY_MS } from '@liveworkspace/api-schema/within-reach';

export async function handleItem(ctx: RouteContext, id: string): Promise<Response> {
  const { request, segments } = ctx;
  const method = request.method;
  const sub = segments[2];

  if (segments.length === 2) {
    if (method === 'GET') return getItem(ctx, id);
    if (method === 'PATCH') return updateItem(ctx, id);
    if (method === 'DELETE') return deleteItem(ctx, id);
  }
  if (segments.length === 3 && method === 'GET' && sub === 'history') return itemHistory(ctx, id);
  // What the item offers a rule's step in another app, for its pickers (automation-steps.ts).
  if (segments.length === 3 && method === 'GET' && sub === 'automation-target')
    return readAutomationTarget(ctx.env, id, ctx.caller);
  if (segments.length === 3 && method === 'POST') {
    if (sub === 'restore') return restoreItem(ctx, id);
    if (sub === 'copy') return copyItem(ctx, id);
    if (sub === 'open') return recordOpen(ctx, id);
    if (sub === 'grant') return grantItem(ctx, id);
    if (sub === 'archive') return archiveItem(ctx, id);
  }
  return notFound();
}

async function getItem(ctx: RouteContext, id: string): Promise<Response> {
  const loaded = await loadItem(ctx.env, id, ctx.caller, 'view');
  if (loaded instanceof Response) return loaded;
  const { row, access } = loaded;
  // Beside the item, how the caller reaches it, for the previews service (liveworkspace/docs/specs/006-media/previews.md): the
  // one tab a link confines them to, and the public link's code when that is their only way in.
  return json({
    item: await itemFor(ctx.env, ctx.caller.person, row, access),
    tabId: access.tabId,
    publicCode: access.public ? access.code : null,
  });
}

// A move is decided on the row as read (its scope, who may move it), so it is written only while the item is still in
// that scope; one archived or moved in between is read again and decided afresh, this many times at most.
const MOVE_TRIES = 3;

async function updateItem(ctx: RouteContext, id: string): Promise<Response> {
  let body: Promise<Record<string, unknown> | null> | undefined;
  const read = () => (body ??= readObject(ctx.request));
  for (let i = 0; i < MOVE_TRIES; i++) {
    const res = await tryUpdate(ctx, id, read);
    if (res) return res;
  }
  return fail(503, 'storage_unavailable');
}

// The item's public links (a Community post's), when it is `ownerId`'s now.
const dropPublicLinks = (db: D1Database, itemId: string, ownerId: string): D1PreparedStatement =>
  db
    .prepare(
      `DELETE FROM share_links WHERE item_id = ?1 AND public = 1
         AND EXISTS (SELECT 1 FROM items WHERE id = ?1 AND owner_id = ?2)`,
    )
    .bind(itemId, ownerId);

type Placed = Pick<
  ItemRow,
  'title' | 'owner_id' | 'team_id' | 'scope' | 'folder_id' | 'updated_at' | 'archived_at'
>;

// One try at a PATCH: its answer, or null when the item left the scope a move was decided on.
async function tryUpdate(
  ctx: RouteContext,
  id: string,
  readBody: () => Promise<Record<string, unknown> | null>,
): Promise<Response | null> {
  const { env, caller, url } = ctx;
  const loaded = await loadItem(env, id, caller, 'edit');
  if (loaded instanceof Response) return loaded;
  const { row, access } = loaded;
  // An app's unarchive door (`?from=archived`) moves only what is in Archived: a live item named there would
  // otherwise be moved to the top of My Work (out of its team and folder) under the word "unarchived".
  if (url.searchParams.get('from') === 'archived' && !isArchived(row))
    return conflict('not_archived');
  const body = await readBody();
  if (!body) return badRequest();

  let title = row.title;
  if (body.title !== undefined) {
    const read = readTitle(body.title, row.title);
    if (!read) return badRequest('invalid_title');
    title = read;
  }
  // A link confined to one tab reaches that tab alone: the item's name is its structure, as every app's rename
  // door holds (tab-scoped share links), so it renames nothing.
  if (title !== row.title && access.tabId !== null) return forbidden();
  const moving = body.folderId !== undefined || body.teamId !== undefined;
  // Filing and team moves belong to the item's owner and team; a link editor may only rename.
  const person = caller.person;
  if (moving && (access.via === 'link' || !person)) return forbidden();
  if (!optionalId(body.teamId)) return badRequest('invalid_team');
  if (!optionalId(body.folderId)) return badRequest('invalid_folder');

  let teamId = row.team_id;
  // The space it is in as the caller names it, and the one asked for: someone else's My Work by its id, their own null.
  const from = access.via === 'team' && row.team_id === null ? spaceIdOf(row) : row.team_id;
  let ownerId = row.owner_id;
  let folderId = row.folder_id;
  // An archived item is in no team and no folder: naming either moves it out (blueprints/archive.md "The move
  // out"); a rename alone leaves it in Archived.
  const archived = isArchived(row);
  if (person && body.teamId !== undefined && (body.teamId ?? null) !== from) {
    const target = body.teamId === myWorkId(person.id) ? null : (body.teamId ?? null);
    // Into or out of a team: joined membership of each team involved.
    if (from && !(await inTeamNow(env, person, from))) return forbidden('not_team_member');
    if (target && !(await inTeamNow(env, person, target))) return forbidden('not_team_member');
    // Leaving a team for their own My Work, it becomes the mover's; into someone else's, that person's (my-work.ts).
    // Out of someone's My Work into a team, it is the mover's there: its old owner may not be in that team.
    const place = placeOf(person.id, target);
    if (place.teamId === null || row.team_id === null) ownerId = place.ownerId;
    teamId = place.teamId;
    // Its folder was in the old scope.
    folderId = null;
  }
  const scope = archived && !moving ? archivedScope(ownerId) : scopeOf(ownerId, teamId);
  const archivedAt = archived && !moving ? row.archived_at : null;
  let folderName: string | null = null;
  if (body.folderId !== undefined) {
    folderId = body.folderId ?? null;
    if (folderId) {
      const folder = await getFolderRow(env, folderId);
      if (!folder || folder.scope !== scope) return notFound('folder_not_found');
      folderName = folder.name;
    }
  }
  // updatedAt is the last content or title change, so a move leaves it.
  const now = Date.now();
  const db = env.INDEX_DB;
  const actorId = person?.id ?? null;
  const events: D1PreparedStatement[] = [];
  // Each write names only what it changes: a rename never puts back the place it read, nor a move the title, so
  // neither undoes an archive, a move or a rename that landed since the read. A move's events ride the same guard.
  const renamed = title !== row.title;
  const landed = moving ? { sql: 'scope = ?', args: [scope] } : undefined;
  if (renamed) {
    events.push(
      ...eventStatements(db, {
        itemId: id,
        type: 'renamed',
        actorId,
        detail: { from: row.title },
        at: now,
        when: landed,
      }),
    );
  }
  if (folderId !== row.folder_id || teamId !== row.team_id || scope !== row.scope) {
    const teamChanged = teamId !== row.team_id;
    events.push(
      ...eventStatements(db, {
        itemId: id,
        type: 'moved',
        actorId,
        detail: teamChanged
          ? { folderName, teamId, fromTeamId: row.team_id }
          : { folderName, teamId },
        at: now,
        // Into, out of or between teams: in the audit log of each team involved; a move between folders, in none.
        auditTeams: teamChanged ? [row.team_id, teamId] : [],
        when: landed,
      }),
    );
  }
  const sets = [
    ...(renamed ? ['title = ?', 'updated_at = ?'] : []),
    ...(moving
      ? ['owner_id = ?', 'team_id = ?', 'scope = ?', 'folder_id = ?', 'archived_at = ?']
      : []),
  ];
  let stored: Placed = row;
  if (sets.length > 0) {
    const [written] = await db.batch<Placed>([
      db
        .prepare(
          `UPDATE items SET ${sets.join(', ')} WHERE id = ?${moving ? ' AND scope = ?' : ''}
           RETURNING title, owner_id, team_id, scope, folder_id, updated_at, archived_at`,
        )
        .bind(
          ...(renamed ? [title, now] : []),
          ...(moving ? [ownerId, teamId, scope, folderId, archivedAt] : []),
          id,
          ...(moving ? [row.scope] : []),
        ),
      ...events,
      // Into another team: its courses are asked of that team now, never of the one it left.
      ...(teamId && teamId !== row.team_id ? movedCourseStatements(db, id, teamId) : []),
      // Out of a team, or out of Archived, into their own work: of no team.
      ...(!teamId && (row.team_id || archived) && moving
        ? [personalCourseStatement(db, JSON.stringify([id]))]
        : []),
      // Now someone else's: a Community post was its author's to make, so its public link goes with them
      // (007-community/community.md "Keeping in step"). Only once the move has landed.
      ...(ownerId !== row.owner_id ? [dropPublicLinks(db, id, ownerId)] : []),
      // Renamed or moved: a Space made by Call is its owner's own now, kept when its call ends (item-calls.md).
      ...(events.length > 0 ? [keepMadeSpace(db, id)] : []),
    ]);
    const after = written?.results[0];
    // Deleted for good since (a rename), or moved or archived (a move: read again, which finds a deleted one gone).
    if (!after) return moving ? null : notFound();
    stored = after;
    if (teamId && teamId !== row.team_id)
      ctx.waitUntil(
        askNewOrganisation(env, id, teamId).catch((err: unknown) =>
          console.warn('[index] moved courses not asked', { error: String(err) }),
        ),
      );
  }
  // Moved out of Archived: its app starts what it runs on its own clock for it again (one-explorer-contracts.md
  // "Where an item stands").
  if (archived && moving) {
    tellStanding(env, ctx.waitUntil, row.app, id, {
      archived: false,
      trashed: row.trashed_at !== null,
      at: now,
    });
  }
  // Renamed: its app names its own content so, and the editors open on it hear it (item-title.ts).
  if (renamed) tellTitle(env, ctx.waitUntil, row.app, id, title);
  // Renamed or moved: its owner's mirror before and after (into or out of a team, one side is personal). A move
  // leaves updatedAt alone, so the signal names the item for the mirror to read on its own.
  if (events.length > 0) {
    const moved = folderId !== row.folder_id || teamId !== row.team_id ? id : undefined;
    touchItem(ctx.drive, row, moved);
    touchItem(ctx.drive, stored, moved);
  }
  const next: ItemRow = { ...row, ...stored };
  const nextAccess: Access = access.via === 'link' ? access : memberAccess(next, person);
  return json({ item: await itemFor(env, person, next, nextAccess) });
}

async function deleteItem(ctx: RouteContext, id: string): Promise<Response> {
  const { env, url, caller } = ctx;
  const loaded = await loadItem(env, id, caller, 'edit', { manage: true });
  if (loaded instanceof Response) return loaded;
  const { row } = loaded;
  // An app's Trash door (`?from=trash`) purges only what is in the Trash: a live item named there is refused, not
  // purged behind the caller's back ("The Trash's doors").
  if (fromTrash(url) && row.trashed_at === null) return conflict('not_trashed');
  const offline = url.searchParams.get('reason') === 'offline';
  // A joined teammate taking a team item, or one in someone's My Work, offline (livediagram/docs/specs/006-document/offline-mode.md "Take
  // Offline"): their copy is in their browser, and from the team's side it is a deletion, so the team's copy goes
  // to the team Trash rather than for good. Only its owner's Take Offline is a move.
  const teammate = offline && caller.person !== null && caller.person.id !== row.owner_id;
  if (url.searchParams.get('permanent') === 'true' && !teammate) {
    const now = Date.now();
    // From the Trash, only while it is still there: a restore that landed since keeps it.
    const purged = await purgeRows(
      env,
      [{ id: row.id, app: row.app }],
      now,
      {
        actorId: caller.person?.id ?? null,
        ...(offline ? { detail: { reason: 'offline' } } : {}),
      },
      { trashed: fromTrash(url) },
    );
    if (purged.length === 0) return conflict('not_trashed');
    // Deleted for good while live it leaves no trace a read of what changed can see: the signal names it. (From the
    // Trash, the mirror's read of the Trash shows it gone.)
    touchItem(ctx.drive, row, row.trashed_at === null ? row.id : undefined);
    ctx.waitUntil(drainTombstonesSoon(env, [row.id]));
    // Its connected tabs still in a host (purged straight from where it lived) are taken out.
    ctx.waitUntil(settleSoon(clearGoneConnections(env)));
    console.info('[index] purged', { app: row.app });
    return noContent();
  }
  // An app's delete door for API clients (`?from=live`) says when the item was already in the Trash, so an agent
  // never hears a fresh stay for one whose purge clock started long ago. Nothing changes.
  if (url.searchParams.get('from') === 'live' && row.trashed_at !== null)
    return fail(410, 'trashed');
  // One already in the Trash keeps its date; nothing is moved and no tier is asked.
  if (row.trashed_at !== null)
    return noContent({
      [TRASH_PURGE_AT_HEADER]: String(trashPurgeDueAt(row.trashed_at, row.purge_at)),
    });
  const reason = url.searchParams.get('reason') === 'empty' ? 'empty' : 'deleted';
  const db = env.INDEX_DB;
  // Its purge date, by its space's owner's tier (trash-retention.ts, Work Tracker 1582): one read of the tier, on the
  // subscription client's minute cache; 30 days with Pro off or while the tier cannot be learnt.
  const days = await trashDaysFor(env, row);
  const now = Date.now();
  const purgeAt = now + days * DAY_MS;
  const results = await db.batch([
    // An empty item tidied away by its app is not news. Recorded before the move and only while the item is out of the
    // Trash, so of two deletes at one moment only the one that moves it is.
    ...(reason === 'deleted'
      ? eventStatements(db, {
          itemId: id,
          type: 'trashed',
          actorId: caller.person?.id ?? null,
          at: now,
          when: { sql: 'trashed_at IS NULL', args: [] },
        })
      : []),
    db
      .prepare(
        'UPDATE items SET trashed_at = ?, trash_reason = ?, purge_at = ? WHERE id = ? AND trashed_at IS NULL',
      )
      .bind(now, reason, purgeAt, id),
  ]);
  if (results.at(-1)!.meta.changes === 0) {
    // Put in the Trash, or deleted for good, since the read: that one was told, and its date stands.
    const there = await getItemRow(env, id);
    if (!there) return notFound();
    return noContent({
      [TRASH_PURGE_AT_HEADER]: String(trashPurgeDueAt(there.trashed_at ?? now, there.purge_at)),
    });
  }
  // Into the Trash: its mirror, its app and the knowledgebases reading it hear.
  afterTrashed(env, ctx.waitUntil, ctx.drive, row, now);
  // Still 204, the date beside it: every caller that reads no body keeps working.
  return noContent({ [TRASH_PURGE_AT_HEADER]: String(purgeAt) });
}

async function restoreItem(ctx: RouteContext, id: string): Promise<Response> {
  const { env, caller, url } = ctx;
  const loaded = await loadItem(env, id, caller, 'edit', { manage: true });
  if (loaded instanceof Response) return loaded;
  // A restore is idempotent for the Explorer and the editors (a second click, the Drive mirror), but an app's Trash
  // door (`?from=trash`) answers what happened: an item that was not in the Trash restored nothing.
  if (fromTrash(url) && loaded.row.trashed_at === null) return conflict('not_trashed');
  const db = env.INDEX_DB;
  const now = Date.now();
  // Recorded before the move and only while the item is in the Trash, so of two restores at one moment only the one
  // that brings it back is.
  const statements = [
    ...eventStatements(db, {
      itemId: id,
      type: 'restored',
      actorId: caller.person?.id ?? null,
      at: now,
      when: { sql: 'trashed_at IS NOT NULL', args: [] },
    }),
    db
      .prepare(
        `UPDATE items SET trashed_at = NULL, trash_reason = NULL, purge_at = NULL
         WHERE id = ? AND trashed_at IS NOT NULL`,
      )
      .bind(id),
    // Restored: a Space made by Call is kept from now on (item-calls.md "When a call ends").
    keepMadeSpace(db, id),
  ];
  const back =
    loaded.row.trashed_at !== null && (await db.batch(statements)).at(-2)!.meta.changes > 0;
  // Deleted for good at the same moment: nothing came back.
  const row = await getItemRow(env, id);
  if (!row) return notFound();
  // Out of the Trash (back to Archived, for an archived item): its mirror, its app and the knowledgebases reading it
  // hear. One that was not in the Trash changed nothing.
  if (back) afterRestored(env, ctx.waitUntil, ctx.drive, loaded.row, now);
  return json({ item: await itemFor(env, caller.person, row, loaded.access) });
}

// `?from=trash`: the call came through an app's Trash door, which acts only on what is in the Trash.
function fromTrash(url: URL): boolean {
  return url.searchParams.get('from') === 'trash';
}

// POST /items/:id/copy: the index makes the row, then asks the app to copy the content. A copy the app
// could not make leaves no row behind.
async function copyItem(ctx: RouteContext, id: string): Promise<Response> {
  const { request, env, caller } = ctx;
  const person = caller.person;
  // A copy needs someone to own it.
  if (!person) return fail(401, 'unauthorized');
  const loaded = await loadItem(env, id, caller, 'view');
  if (loaded instanceof Response) return loaded;
  const { row: from, access } = loaded;
  if (isArchived(from)) return archivedRefusal();
  const body = await readObject(request);
  if (!body) return badRequest();
  let title = copyName(from.title);
  if (body.title !== undefined) {
    const read = readTitle(body.title);
    if (!read) return badRequest('invalid_title');
    title = read;
  }
  // Their own or their team's stays where it is; anything reached through a link lands in their root.
  const own = access.via !== 'link';
  const now = Date.now();
  const teamId = own ? from.team_id : null;
  // A copy in someone's My Work is theirs, as what is made there is.
  const ownerId = own && teamId === null ? from.owner_id : person.id;
  const row: ItemRow = {
    ...from,
    id: crypto.randomUUID(),
    owner_id: ownerId,
    team_id: teamId,
    scope: scopeOf(ownerId, teamId),
    folder_id: own ? from.folder_id : null,
    title,
    created_at: now,
    updated_at: now,
    trashed_at: null,
    trash_reason: null,
    archived_at: null,
  };
  await insertItem(env, row, { copiedFrom: from.title }, 'created', person.id);
  // A link scoped to one tab copies only that tab. The app hears who copies, the link they came in by and their level, so
  // the copy carries only what they may read, the address they copy from, for what it counts per network (a
  // Community post's copies), and the row's title, so the copy opens with the name the Explorer lists.
  const copied = await callApp(
    env,
    from.app,
    'POST',
    `/items/${encodeURIComponent(from.id)}/copy-to/${encodeURIComponent(row.id)}`,
    {
      tabId: access.tabId,
      by: person.id,
      code: access.code,
      level: access.level,
      ip: clientIpOf(request, env),
      title,
    },
  );
  if (!copied.ok) {
    // The app may have written the copy, or still be writing it, when its answer was lost: the tombstone has it dropped
    // by the frequent cron, once any write is over, so no content is kept that nobody can open.
    await purgeRows(env, [row]);
    console.warn('[index] copy failed', { app: from.app, error: copied.error });
    return fail(502, 'copy_failed');
  }
  touchItem(ctx.drive, row);
  // Through a link: Copied by a Visitor, in the source's owner's History.
  recordVisitorCopy(env, ctx.waitUntil, from, person, access, now);
  return json(
    { item: await itemFor(env, person, row, memberAccess(row, person)) },
    { status: 201 },
  );
}

// Recent opens this isolate has written, so a burst never reaches D1. Oldest out first.

async function grantItem(ctx: RouteContext, id: string): Promise<Response> {
  const { env, caller } = ctx;
  const loaded = await loadItem(env, id, caller, 'view');
  // A refusal is answered as it is and never names a share link: only the link a caller was given opens the item
  // ("Opened by its editor address").
  if (loaded instanceof Response) return loaded;
  const { row, access } = loaded;
  // An archived item is never granted: its owner (the only one who still reaches it) hears why.
  if (isArchived(row)) return archivedRefusal();
  const sub = caller.person ? caller.person.id : `link:${access.code}`;
  const grant = await mintGrant(env, {
    app: row.app,
    sub,
    itemId: row.id,
    level: access.level,
    tabId: access.tabId,
    ownerId: row.owner_id,
    teamId: row.team_id,
    trashed: row.trashed_at !== null,
    link: access.via === 'link' ? access.code : null,
  });
  if (!grant) return fail(503, 'grants_unavailable');
  // Through a link: Opened by a Visitor, in the owner's History.
  recordVisitorOpen(env, ctx.waitUntil, row, caller.person, access);
  return json(grant);
}
