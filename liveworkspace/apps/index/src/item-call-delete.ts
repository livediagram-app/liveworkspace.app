// Delete Meeting (liveworkspace/docs/specs/004-index/item-calls.md "Deleting a meeting", Work Tracker 2060): a meeting
// that is over goes for good, for everyone, by any Editor of the whole item, whoever started it.
//
//   DELETE /items/:id/calls/:call   → 204
//
// What a meeting holds is its row and its invites (which cascade): a call stores no recording or transcript. The
// summary's page and the plan are items of their own, so they stay. A Space made by Call goes to the Trash, as the
// quarter-hourly run would have put it there. A live call is never deleted.

import { ITEM_CALL_START_GRACE_MS } from '@liveworkspace/index-client';
import { loadItem, type Loaded } from './access';
import type { Person } from './auth';
import { isId } from './codec';
import { isDelegate } from './connections';
import type { RouteContext } from './context';
import { conflict, forbidden, noContent, notFound } from './http';
import { clearRoomMark } from './item-call-end';
import {
  callOf,
  CALL_COLUMNS,
  newestCallOfSpace,
  tellItemCalls,
  type CallRow,
} from './item-call-reads';
import { trashEndedSpace } from './item-call-sweep';

/** Whether this reader may delete the item's meetings: an Editor of the whole item (a meeting is about all of it, so a
 *  link to one tab is not enough), in person, while the item is out of the Trash and Archived. */
export const mayDeleteMeetings = ({ row, access }: Loaded, person: Person | null): boolean =>
  access.level === 'edit' &&
  access.tabId === null &&
  !access.public &&
  !isDelegate(person) &&
  row.trashed_at === null &&
  row.archived_at === null;

export async function deleteMeeting(
  ctx: RouteContext,
  itemId: string,
  callId: string,
): Promise<Response> {
  const { env, caller } = ctx;
  if (!isId(callId)) return notFound();
  const loaded = await loadItem(env, itemId, caller, 'view');
  if (loaded instanceof Response) return loaded;
  // The Community shows no meetings, and an item put away has none to tidy.
  const { row: item, access } = loaded;
  if (access.public || item.trashed_at !== null || item.archived_at !== null) return notFound();
  if (!mayDeleteMeetings(loaded, caller.person)) return forbidden();
  const db = env.INDEX_DB;
  // Named by the item too: another item's meeting is not this Editor's to delete.
  const call = await db
    .prepare(`SELECT ${CALL_COLUMNS} FROM item_calls WHERE id = ? AND item_id = ?`)
    .bind(callId, itemId)
    .first<CallRow>();
  if (!call) return notFound('meeting_gone');
  const now = Date.now();
  if (callOf(env, call, now).live) return conflict('meeting_live');
  // Before the row goes: the Space's own checks read it.
  const spaceTrashed = await trashEndedSpace(
    { env, waitUntil: ctx.waitUntil, drive: ctx.drive },
    call.id,
    now,
  );
  // Live (isLive, in SQL), asked again by the statement that deletes, so someone rejoining meanwhile keeps their call.
  const gone = await db
    .prepare(
      `DELETE FROM item_calls WHERE id = ? AND item_id = ?
         AND NOT (space_id IS NOT NULL AND ended_at IS NULL AND (people > 0 OR started_at >= ?))
       RETURNING id`,
    )
    .bind(call.id, itemId, now - ITEM_CALL_START_GRACE_MS)
    .first<{ id: string }>();
  if (!gone) {
    const still = await db.prepare('SELECT 1 FROM item_calls WHERE id = ?').bind(call.id).first();
    return still ? conflict('meeting_live') : notFound('meeting_gone');
  }
  ctx.waitUntil(
    Promise.all([
      tellItemCalls(env, item, call.space_id ?? call.id),
      call.space_id ? dropMark(ctx, call.space_id, call.started_at) : null,
    ]),
  );
  console.info('[index] meeting deleted', {
    app: item.app,
    by: caller.person?.id === call.host_id ? 'host' : 'editor',
    spaceTrashed,
  });
  return noContent();
}

// The Space's room holds the id of its newest call alone: cleared when that was this one, never when a later call (of
// any item) has the Space now.
async function dropMark(ctx: RouteContext, spaceId: string, startedAt: number): Promise<void> {
  const newest = await newestCallOfSpace(ctx.env, spaceId);
  if (!newest || newest.started_at < startedAt) await clearRoomMark(ctx.env, spaceId);
}
