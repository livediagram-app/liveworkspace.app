// POST /items/patches (blueprint item-store.md "Interfaces and contracts: REST"): many items changed at once, such
// as a deleted card type's or a removed column's cards sent to the Trash. Every id must exist (and, in a tab-scoped
// grant, be in scope), each patch is read as a single one is, and every resulting item is checked before anything
// is written, so one refusal refuses the request, naming the item. The updates land in one D1 batch, each guarded
// by the rev read, with one store rev raise and one room op; an item a concurrent write moved on is read again and
// retried, the others kept (item-write-loop.ts): a retry that then fails carries the items already landed.
import type { ItemsResponse } from '@liveplanner/api-schema';
import {
  ITEM_BULK_MAX,
  applyPatch,
  fieldsWithinBounds,
  readItemMerge,
  readItemPatch,
  type Item,
  type ItemPatchOf,
  type ItemRejection,
  type ItemWriteBounds,
} from '@liveplanner/items';
import { badRequest, forbidden, json } from '../responses';
import { sendIdOf } from '../plan-room/taken-writes';
import { readBody, type PlanRouteContext } from './context';
import {
  calculatedSet,
  timeTracked,
  clearedRequired,
  excludedStatus,
  entryRefused,
  forCaller,
  itemCaller,
  itemNotFound,
  isItemEditor,
  blockersRefused,
  editorOnly,
  rejectedRead,
  writer,
  mappedWrite,
  scopedForeignImage,
} from './item-route-kit';
import { writeItemsWithRetry } from './item-write-loop';
import { historyTagOf } from './item-history-route';
import { mergeStamped, moveMergedThreads, prepareMerge } from './item-merge';

// A refusal that names the item it is about.
function rejectedFor(id: string, error: ItemRejection, field?: string, message?: string): Response {
  console.info('[items] items.rejected', { error, field, id });
  return json(
    { error, id, ...(field ? { field } : {}), ...(message ? { message } : {}) },
    { status: 400 },
  );
}

function readPatches(raw: unknown, bounds?: ItemWriteBounds): ItemPatchOf[] | Response {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > ITEM_BULK_MAX)
    return badRequest(`items must be 1 to ${ITEM_BULK_MAX} items`);
  const out: ItemPatchOf[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || typeof (entry as { id?: unknown }).id !== 'string')
      return badRequest('each item needs its id');
    const { id, ...body } = entry as Record<string, unknown> & { id: string };
    const patch = readItemPatch(body, bounds);
    if (typeof patch === 'string') return rejectedRead(patch, body.set, 'patch', id, bounds);
    const sendId = sendIdOf(body.sendId);
    out.push({ id, patch, ...(sendId ? { sendId } : {}) });
  }
  return out;
}

export async function patches(ctx: PlanRouteContext, projectId: string): Promise<Response> {
  const caller = await itemCaller(ctx, projectId, 'participate');
  if (caller instanceof Response) return caller;
  const body = await readBody(ctx);
  if (body instanceof Response) return body;
  const wanted = readPatches(body.items, caller.bounds);
  if (wanted instanceof Response) return wanted;
  if (caller.scope && wanted.some((w) => !caller.scope!.has(w.id))) return itemNotFound();
  // A merge (docs/specs/026-plan/items.md "Merging cards"): an Editor's, moving every link, recorded on both cards.
  const merge = readItemMerge(body.merge);
  if (merge === 'invalid') return badRequest('merge must name two different cards');
  const merging = merge ? await prepareMerge(ctx, caller, projectId, wanted, merge) : null;
  if (merging instanceof Response) return merging;
  // A patch the merge adds goes under the write's own name, so a merge sent again adds nothing either.
  const named = wanted.find((w) => w.sendId)?.sendId;
  const all = (merging?.patches ?? wanted).map((p) =>
    p.sendId || !named ? p : { ...p, sendId: named },
  );
  const undo = body.undo === true;
  const by = await writer(ctx, caller.owner);
  const now = Date.now();
  const result = await writeItemsWithRetry(
    ctx,
    caller,
    projectId,
    all,
    async (pending, stored, read) => {
      // On the first read, a missing item refuses the request; a retried one deleted meanwhile is left out.
      if (read.attempt === 1 && read.missing > 0) return itemNotFound();
      // Each item's patches applied in order: an item patched twice is written once, as it ends.
      const nexts = new Map<string, Item>();
      for (const { id, patch } of pending) {
        const at = nexts.get(id) ?? stored.get(id)!;
        nexts.set(id, applyPatch(at, mappedWrite(caller, at, patch, undo), { now, by }));
      }
      // The kept card is edited by the merge even when it takes no value from the other side: stamped now, so its
      // history's `merged` entry carries this write's time and person.
      const kept = merge ? nexts.get(merge.keep) : undefined;
      if (merge && kept) nexts.set(merge.keep, mergeStamped(kept, { now, by }));
      // Every item is checked before any of this attempt's batch is written.
      for (const [id, next] of nexts) {
        if (excludedStatus(caller, next, stored.get(id)!, undo))
          return rejectedFor(id, 'status_excluded', 'status');
        const entry = await entryRefused(ctx.env, caller, next, stored.get(id)!, undo);
        if (entry) return rejectedFor(id, 'status_condition', 'status', entry);
        const calculated = calculatedSet(caller, next, stored.get(id), undo);
        if (calculated) return rejectedFor(id, 'field_calculated', calculated);
        const timed = timeTracked(caller, next, stored.get(id));
        if (timed) return rejectedFor(id, 'field_time_tracked', timed);
        const cleared = clearedRequired(caller, next, stored.get(id)!, undo);
        if (cleared) return rejectedFor(id, 'field_required', cleared);
        if (editorOnly(stored.get(id)!, next) && !(await isItemEditor(ctx, caller)))
          return forbidden();
        const bound = fieldsWithinBounds(next.fields);
        if (bound) return rejectedFor(id, bound);
      }
      // Blockers are an Editor's, and the batch never closes a loop (docs/specs/026-plan/item-types.md "Blocked By").
      const blocked = await blockersRefused(
        ctx,
        caller,
        [...nexts].map(([id, next]) => ({ before: stored.get(id)!, next })),
      );
      if (blocked) return blocked;
      // A tab-scoped writer places only its tab's pictures or its own (items.md "What a tab-scoped writer places").
      const foreign = await scopedForeignImage(
        ctx,
        caller,
        [...nexts].map(([id, next]) => ({ before: stored.get(id)!, next })),
      );
      if (foreign) return rejectedFor(foreign.id, 'field_value_invalid', foreign.field);
      return nexts;
    },
    { tag: historyTagOf(ctx, undo), ...(merging ? { extra: merging.history } : {}) },
  );
  if (result instanceof Response) return result;
  console.info('[items] patched', { projectId, count: result.done.size });
  if (merge && result.done.has(merge.from)) {
    const threads = await moveMergedThreads(ctx, caller, projectId, merge);
    console.info('[items] merged', { projectId, cards: result.done.size, threads });
  }
  const answer: ItemsResponse = {
    items: forCaller(caller, [...result.done.values()]),
    rev: result.rev,
  };
  return json(answer);
}
