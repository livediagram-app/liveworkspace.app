// A merge carried by POST /items/patches (`merge: { keep, from }`; docs/specs/026-plan/items.md "Merging cards",
// blueprint item-store.md "Merging cards"): who may merge, the links the editor's write missed (added to the same
// batch), the history each card records, and the merged-away card's comment threads added to the kept card once the
// write has landed. Never AI: the write's values are the ones the person picked.
import {
  TRASH_STATUS,
  cardRefOrKey,
  heldStampPerson,
  mergeCardName,
  mergeLinkPatches,
  typesOf,
  type Item,
  type ItemHistoryChange,
  type ItemMerge,
  type ItemPatchOf,
  type WriteContext,
} from '@liveplanner/items';
import type { CardRef } from '@liveplanner/project';
import { readItems, readItemsMentioning } from '../db';
import { linksOfItem } from '../db/card-threads';
import { planRoom } from '../plan-client';
import {
  linkThread,
  unlinkThread,
  writeThread,
  type ThreadOp,
} from '../plan-room/card-thread-store';
import { forbidden, json } from '../responses';
import type { PlanRouteContext } from './context';
import { isItemEditor, itemNotFound, type ItemCaller } from './item-route-kit';

export type PreparedMerge = {
  // The write's patches with any link the editor did not send.
  patches: ItemPatchOf[];
  // The changes each card's history entry carries beside its field changes.
  history: (after: Item) => ItemHistoryChange[];
};

const mergeRefused = (error: string, status: number) => {
  console.info('[items] merge.refused', { error });
  return json({ error }, { status });
};

/** The merge checked and completed, or its refusal: an Editor of the whole plan (never an agent's token or a link
 *  confined to one tab), naming two cards that exist, the merged-away one sent to the Trash by this write. */
export async function prepareMerge(
  ctx: PlanRouteContext,
  caller: ItemCaller,
  projectId: string,
  wanted: readonly ItemPatchOf[],
  merge: ItemMerge,
): Promise<PreparedMerge | Response> {
  if (ctx.token !== null) return forbidden();
  if (caller.scope) return mergeRefused('merge_needs_every_card', 403);
  if (!(await isItemEditor(ctx, caller))) return forbidden();
  const trashes = wanted.some(
    (w) => w.id === merge.from && w.patch.set?.['status'] === TRASH_STATUS,
  );
  if (!trashes) return mergeRefused('merge_invalid', 400);
  const pair = await readItems(ctx.env, projectId, [merge.keep, merge.from]);
  const keep = pair.find((i) => i.id === merge.keep);
  const from = pair.find((i) => i.id === merge.from);
  if (!keep || !from) return itemNotFound();
  const types = typesOf(caller.doc?.itemTypes);
  // A link someone made a moment before the editor sent its write moves too (by the store as it is now).
  const sent = new Set(wanted.map((w) => w.id));
  const missed = mergeLinkPatches(
    await readItemsMentioning(ctx.env, projectId, from.id),
    types,
    from.id,
    keep,
    sent,
  );
  if (missed.length) console.info('[items] merge.links.added', { count: missed.length });
  const keepName = mergeCardName(cardRefOrKey(keep, types), keep);
  const fromName = mergeCardName(cardRefOrKey(from, types), from);
  // The kept card records the merge even when it takes nothing from the other side (the two matched, or every pick was
  // its own): an empty patch still writes it, so its history gains the `merged` entry.
  const touched = [...wanted, ...missed].some((w) => w.id === keep.id);
  return {
    patches: [...(touched ? [] : [{ id: keep.id, patch: {} }]), ...wanted, ...missed],
    history: (after) =>
      after.id === keep.id
        ? [{ kind: 'merged', from: fromName }]
        : after.id === from.id
          ? [{ kind: 'mergedInto', into: keepName }]
          : [],
  };
}

/** The kept card as the merge leaves it: edited now, by the person merging, whatever it took from the other side. */
export const mergeStamped = (item: Item, { now, by }: Pick<WriteContext, 'now' | 'by'>): Item => ({
  ...item,
  updatedAt: now,
  updatedBy: heldStampPerson(by, [item]),
});

const defer = (ctx: PlanRouteContext) => (p: Promise<unknown>) => {
  if (ctx.waitUntil) ctx.waitUntil(p);
  else void p;
};

/** Every thread on the merged-away card added to the kept card (as Add Thread to Card does), once the merge has
 *  landed. A thread already on the kept card is left; one that cannot take it (its 20 cards, the kept card's 50
 *  threads, a home gone) stays on the merged-away card alone, logged, never dropped. Answers how many moved. */
export async function moveMergedThreads(
  ctx: PlanRouteContext,
  caller: ItemCaller,
  projectId: string,
  merge: ItemMerge,
): Promise<number> {
  const [fromLinks, keepLinks] = await Promise.all([
    linksOfItem(ctx.env, projectId, merge.from),
    linksOfItem(ctx.env, projectId, merge.keep),
  ]);
  const onKeep = new Set(keepLinks.map((l) => l.threadId));
  const actor = { owner: caller.owner, editor: true, agent: false };
  let moved = 0;
  for (const link of fromLinks) {
    if (onKeep.has(link.threadId)) continue;
    const linked = await linkThread(ctx.env, projectId, {
      threadId: link.threadId,
      home: link.home,
      itemId: merge.keep,
      openComments: link.openComments,
    });
    if (!linked.ok) {
      console.info('[items] merge.thread.kept', { error: linked.error });
      continue;
    }
    const card: CardRef = {
      projectId,
      itemId: merge.keep,
      key: linked.key,
      ...(linked.ref ? { ref: linked.ref } : {}),
    };
    const op: ThreadOp = { kind: 'change', change: { kind: 'addCard', card }, actor };
    const out =
      link.home === projectId
        ? await writeThread(ctx.env, projectId, link.threadId, op, projectId, defer(ctx))
        : await planRoom(ctx.env, link.home).threadWrite(link.threadId, op, projectId);
    if (!out.ok) {
      await unlinkThread(ctx.env, projectId, link.threadId, merge.keep);
      console.info('[items] merge.thread.kept', { error: out.error });
      continue;
    }
    moved += 1;
  }
  return moved;
}
