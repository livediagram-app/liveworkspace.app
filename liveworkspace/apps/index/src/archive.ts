// Archived (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Archived", blueprints/archive.md): an item its
// owner put away. It moves to their archive scope (`a:<owner>`), which no person's or team's list reads, and loses
// every way anyone else had in (its links, its team) and every row that would list it (opens, use days, the
// Inbox), in one batch. Its owner still reaches it (directAccess reads owner_id), so its preview draws, but no
// grant is signed for it: it is moved out first, by a PATCH naming a folder or a team (items.ts).

import { loadItem } from './access';
import { callApp } from './app-calls';
import { archivedScope } from './auth';
import type { RouteContext } from './context';
import { touchItem } from './drive';
import type { Env } from './env';
import { conflict, fail, forbidden, json, notFound } from './http';
import { decorate, getItemRow, type Access, type ItemRow } from './rows';
import { eventStatements } from './events';
import { tellStanding } from './standing';
import { keepMadeSpace } from './item-call-sweep';

/** Whether a row is in its owner's Archived. */
export const isArchived = (row: Pick<ItemRow, 'archived_at'>) => row.archived_at != null;

/** The refusal every opening verb answers an archived item's owner (grant, open, copy, share). */
export const archivedRefusal = () => conflict('archived');

// The tables that hold an item's Inbox rows, children first. Its app pushes the threads, actions, forms and suggested
// edits again when the item is back, which gives its owner their Inbox and its forms their links again
// (blueprints/archive.md "What comes back"). Who had read a form is cleared apart (archiveStatements).
const INBOX_TABLES = [
  'collab_thread_people',
  'collab_threads',
  'collab_actions',
  'collab_forms',
  'collab_suggestions',
  // Its updates (their people go with them), and its rules' notices and its cards' moves.
  'item_updates',
  'automation_notices',
] as const;

/** The statements that archive `row` at `now`, in the order blueprints/archive.md lists them. The first writes only while
 *  the item is still its owner's, in the team read and out of Archived and the Trash; every one after it only once it
 *  has, so an item that moved, was trashed or was archived meanwhile keeps its links, its Inbox and its History. */
function archiveStatements(
  env: Env,
  row: ItemRow,
  actorId: string | null,
  now: number,
): D1PreparedStatement[] {
  const db = env.INDEX_DB;
  const to = archivedScope(row.owner_id);
  const landed = 'EXISTS (SELECT 1 FROM items i WHERE i.id = ? AND i.archived_at = ?)';
  const byItem = (table: string) =>
    db.prepare(`DELETE FROM ${table} WHERE item_id = ? AND ${landed}`).bind(row.id, row.id, now);
  return [
    db
      .prepare(
        `UPDATE items SET archived_at = ?, scope = ?, team_id = NULL, folder_id = NULL
         WHERE id = ? AND owner_id = ? AND team_id IS ? AND archived_at IS NULL AND trashed_at IS NULL`,
      )
      .bind(now, to, row.id, row.owner_id, row.team_id),
    // "To Archived", in its team's audit log when it left one.
    ...eventStatements(db, {
      itemId: row.id,
      type: 'moved',
      actorId,
      detail: { folderName: 'Archived', teamId: null, fromTeamId: row.team_id, archived: '1' },
      at: now,
      auditTeams: row.team_id ? [row.team_id] : [],
      when: { sql: 'archived_at = ?', args: [now] },
    }),
    // Its links, its password and what they let people keep, for good.
    byItem('shared_with'),
    byItem('share_links'),
    byItem('share_passwords'),
    byItem('share_sign_in'),
    // Every person's Recent and Most Used rows, so moving it out starts fresh.
    byItem('opens'),
    byItem('use_days'),
    // Its Inbox: threads, the people in them, actions, forms, suggestions, updates and notices.
    ...INBOX_TABLES.map(byItem),
    // How far its owner had read each form stays: only this index holds it, so what they had seen would come back as new.
    db
      .prepare(`DELETE FROM collab_form_reads WHERE item_id = ? AND person_id <> ? AND ${landed}`)
      .bind(row.id, row.owner_id, row.id, now),
    // The invitations to its calls.
    db
      .prepare(
        `DELETE FROM item_call_invites WHERE call_id IN (SELECT id FROM item_calls WHERE item_id = ?) AND ${landed}`,
      )
      .bind(row.id, row.id, now),
    // A Space made by Call, put away by its owner, is kept when its call ends (item-calls.md "When a call ends").
    keepMadeSpace(db, row.id),
  ];
}

// An item moved, trashed or archived between the read and the write is read again and decided afresh, this many times.
const ARCHIVE_TRIES = 3;

// POST /items/:id/archive: its owner's alone.
export async function archiveItem(ctx: RouteContext, id: string): Promise<Response> {
  for (let i = 0; i < ARCHIVE_TRIES; i++) {
    const res = await tryArchive(ctx, id);
    if (res) return res;
  }
  return fail(503, 'storage_unavailable');
}

// One try: its answer, or null when the item changed place since it was read.
async function tryArchive(ctx: RouteContext, id: string): Promise<Response | null> {
  const { env, caller } = ctx;
  const loaded = await loadItem(env, id, caller, 'edit', { manage: true });
  if (loaded instanceof Response) return loaded;
  const { row } = loaded;
  const person = caller.person;
  // A team's item is its maker's to archive; another teammate edits it, but it isn't theirs to put away.
  if (!person || person.id !== row.owner_id) return forbidden('not_owner');
  const own: Access = { level: 'edit', tabId: null, via: 'owner', code: null };
  const answer = async (next: ItemRow) => {
    const [item] = await decorate(env, person, [next], new Map([[next.id, own]]));
    return json({ item });
  };
  if (isArchived(row)) return answer(row);
  if (row.trashed_at !== null) return conflict('trashed');
  const { results: links } = await env.INDEX_DB.prepare(
    'SELECT code FROM share_links WHERE item_id = ?',
  )
    .bind(id)
    .all<{ code: string }>();
  const now = Date.now();
  const [written] = await env.INDEX_DB.batch(archiveStatements(env, row, person.id, now));
  if ((written?.meta.changes ?? 0) === 0) return null;
  // Its app stops what it runs on its own clock for it (one-explorer-contracts.md "Where an item stands").
  const told = tellStanding(env, ctx.waitUntil, row.app, id, {
    archived: true,
    trashed: false,
    at: now,
  });
  // Its links are revoked for good once the standing is answered: the standing closes every open session as archived
  // (4010, one-explorer.md "Archived from elsewhere while open"), so a link's visitor hears that, not the revoke's close.
  const codes = links.map((l) => l.code);
  if (codes.length > 0) {
    ctx.waitUntil(
      told
        .then(() =>
          callApp(env, row.app, 'POST', `/items/${encodeURIComponent(id)}/revoke`, { codes }),
        )
        .then((res) => {
          if (!res.ok)
            console.warn('[index] revoke not delivered', { app: row.app, error: res.error });
        }),
    );
  }
  // Its owner's mirror (a team item's leaves no personal mirror behind), naming it: archiving moves it out of its
  // folder and leaves updatedAt alone.
  touchItem(ctx.drive, { owner_id: row.owner_id, team_id: null }, row.id);
  console.info('[index] archived', {
    app: row.app,
    team: row.team_id !== null,
    links: codes.length,
  });
  const archived = await getItemRow(env, id);
  return archived ? answer(archived) : notFound();
}
