// The bulk item write both /items/patches and /items/tally make (docs/specs/026-plan/items.md): read the wanted
// items, build each one's next state, write them in one D1 batch guarded by the revs read, relay what landed, and
// retry the rest a concurrent write moved on. A batch that would take the plan past its fields budget is refused
// (`plan_full`) before it is written. A failure after some items landed (a refusal while building a retry,
// or still busy after the last attempt) carries them (`items`, `rev`, as a success's answer), so the caller keeps
// them rather than taking the whole request as unwritten, and never sends a landed tally again.
import type { ItemsResponse } from '@liveplanner/api-schema';
import {
  ITEM_WRITE_RETRIES,
  historyChangesOf,
  type Item,
  type ItemHistoryChange,
  type ItemHistoryTag,
} from '@liveplanner/items';
import { fieldsGrowth, planFullFor, readItems, updateItemsAtRev } from '../db';
import { appendItemHistory } from '../db/item-history';
import { takenParts } from '../plan-room/taken-writes';
import { json } from '../responses';
import type { PlanRouteContext } from './context';
import {
  forCaller,
  itemBusy,
  itemRetryPause,
  planFull,
  relay,
  type ItemCaller,
} from './item-route-kit';
import { writeSource } from './automation-source';
import { admitRemovals, trashedBy } from './item-removal-gate';

// One attempt's next states by id, or a refusal. `missing`: how many wanted ids were not found on this read.
type BuildItems<T> = (
  pending: T[],
  stored: Map<string, Item>,
  read: { attempt: number; missing: number },
) => Promise<Map<string, Item> | Response>;

// A failure after some items landed: the refusal's body with the landed items added.
async function withLanded(
  refusal: Response,
  caller: ItemCaller,
  done: Map<string, Item>,
  rev: number,
): Promise<Response> {
  if (done.size === 0) return refusal;
  const body = await refusal.json<Record<string, unknown>>();
  console.info('[items] items.write.partial', { landed: done.size, error: body.error });
  const answer: ItemsResponse = { items: forCaller(caller, [...done.values()]), rev };
  return json({ ...body, ...answer }, { status: refusal.status });
}

// The written items, or a refusal (carrying any that landed). An id gone since is left out of the retry. `history`:
// each landed card's history entry is kept, with its tag (docs/specs/026-plan/items.md "History"); a tally keeps none.
// An entry's `sendId` names the write it came in (plan-room/taken-writes.ts): one taken before is answered with its card
// as it is now, nothing written, so a write sent again never counts twice nor lands over what came after it.
// `extra`: changes a card's entry carries beside what the write changed (a merge's, items.md "Merging cards").
export async function writeItemsWithRetry<T extends { id: string; sendId?: string }>(
  ctx: PlanRouteContext,
  caller: ItemCaller,
  projectId: string,
  wanted: T[],
  build: BuildItems<T>,
  history?: { tag?: ItemHistoryTag; extra?: (after: Item) => ItemHistoryChange[] },
): Promise<{ done: Map<string, Item>; rev: number } | Response> {
  const done = new Map<string, Item>();
  let pending = wanted;
  let rev = -1;
  for (let attempt = 1; attempt <= ITEM_WRITE_RETRIES; attempt += 1) {
    const ids = [...new Set(pending.map((p) => p.id))];
    const stored = new Map((await readItems(ctx.env, projectId, ids)).map((i) => [i.id, i]));
    pending = pending.filter((p) => stored.has(p.id));
    const taken = await takenParts(
      ctx.env,
      projectId,
      pending.flatMap((p) => (p.sendId ? [{ sendId: p.sendId, part: p.id }] : [])),
    );
    const isAgain = (p: T) => !!p.sendId && taken({ sendId: p.sendId, part: p.id });
    const again = pending.filter(isAgain);
    if (again.length > 0) {
      console.info('[items] items.write.again', { projectId, count: again.length });
      for (const { id } of again) if (!done.has(id)) done.set(id, stored.get(id)!);
      pending = pending.filter((p) => !isAgain(p));
      if (pending.length === 0) break;
    }
    const nexts = await build(pending, stored, { attempt, missing: ids.length - stored.size });
    if (nexts instanceof Response) return withLanded(nexts, caller, done, rev);
    if (nexts.size === 0) break;
    // The plan fields budget (items.md "Limits"): refused only when this attempt grows the plan past it.
    const growth = fieldsGrowth(
      [...nexts].map(([id, next]) => ({ before: stored.get(id)!, next })),
    );
    if (await planFullFor(ctx.env, projectId, growth))
      return withLanded(planFull(), caller, done, rev);
    // Cards moved into the Trash are removals the room's guard judges (item-removal-gate.ts); a held batch writes
    // nothing of this attempt.
    const trashed = trashedBy([...nexts].map(([id, next]) => ({ before: stored.get(id)!, next })));
    const ticket = await admitRemovals(ctx, caller, trashed);
    if (ticket instanceof Response) return withLanded(ticket, caller, done, rev);
    // The names of the writes behind each card's next state, to be noted as taken with it.
    const sendIds = new Map<string, string[]>();
    for (const { id, sendId } of pending)
      if (sendId) sendIds.set(id, [...(sendIds.get(id) ?? []), sendId]);
    const written = await updateItemsAtRev(
      ctx.env,
      projectId,
      [...nexts].map(([id, next]) => ({
        next,
        expectedRev: stored.get(id)!.rev,
        sendIds: sendIds.get(id),
      })),
    );
    rev = written.rev;
    ticket.release(trashed.filter((id) => !written.landed.has(id)));
    const landed = [...nexts.values()].filter((i) => written.landed.has(i.id));
    if (landed.length) relay(ctx, projectId, landed, [], rev, caller.owner);
    if (landed.length && history) {
      const writes = landed.map((after) => {
        const before = stored.get(after.id)!;
        const extra = history.extra?.(after) ?? [];
        return extra.length
          ? { before, after, changes: [...extra, ...historyChangesOf(before, after)] }
          : { before, after };
      });
      await appendItemHistory(ctx.env, projectId, writes, history.tag, writeSource(ctx, projectId));
    }
    for (const item of landed) done.set(item.id, item);
    pending = pending.filter((p) => !written.landed.has(p.id));
    if (pending.length === 0) break;
    console.info('[items] items.write.retry', { projectId, attempt, left: pending.length });
    if (attempt < ITEM_WRITE_RETRIES) await itemRetryPause(attempt);
  }
  if (pending.length) return withLanded(itemBusy(), caller, done, rev);
  return { done, rev };
}
