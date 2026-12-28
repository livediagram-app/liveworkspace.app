// An Offline project's card, sheet, thread and card type writes on their way to its record, as the page goes (docs/specs/006-project/
// offline-mode.md "The last edits as the page goes"). A field left by the closing page writes its card or cell then,
// and that write never lands: each is kept beside the record's other last edits, with the content it was made over, and
// put in at the next read where the record still holds that (offline-writes-restore.ts).
import type { ItemTypeCatalogue } from '@liveplanner/items';
import { isPageLeaving, onLeaveKeep } from '@liveworkspace/workbench/lib/page-leave';
import {
  offlineParkWrites,
  offlineSaveItemTypes,
  type OfflineProjectRecord,
} from './offline-store';
import {
  partHash,
  withItemTypes,
  writeTouches,
  type KeptWrite,
  type OfflineWriteOp,
} from './offline-write-parts';

type Flying = {
  op: OfflineWriteOp;
  /** The record with the write in it; throws where it is refused. */
  apply: (rec: OfflineProjectRecord) => OfflineProjectRecord;
};

const flying = new Map<string, Set<Flying>>();
const parked = new Map<string, () => void>();
// The record as this browser tab last read or wrote it, its tabs left out: what the writes on their way go over.
let known: OfflineProjectRecord | null = null;

/** The record was read, or a write landed. */
export function noteWritesRecord(rec: OfflineProjectRecord | null): void {
  if (!rec) return;
  // A read begun before a write landed says less than what is known.
  if (known?.id === rec.id && (rec.itemsRev ?? 0) < (known.itemsRev ?? 0)) return;
  known = { ...rec, tabs: [] };
}

function park(projectId: string): void {
  parked.get(projectId)?.();
  parked.delete(projectId);
  let rec = known?.id === projectId ? known : null;
  const writes: KeptWrite[] = [];
  for (const { op, apply } of flying.get(projectId) ?? []) {
    if (!rec) break;
    const over = Object.fromEntries(writeTouches(op).map((id) => [id, partHash(rec!, op, id)]));
    try {
      rec = apply(rec);
      writes.push({ op, over });
    } catch {
      // Refused here, as it will be by the record.
    }
  }
  if (writes.length > 0) parked.set(projectId, offlineParkWrites(projectId, writes, Date.now()));
}

onLeaveKeep(() => {
  for (const id of flying.keys()) park(id);
});

/** Runs a write to an Offline project's record, kept in this browser while the page is going until it has landed. */
export async function sendOfflineWrite<T>(
  projectId: string,
  op: OfflineWriteOp,
  apply: Flying['apply'],
  run: () => Promise<{ rec: OfflineProjectRecord | null; answer: T }>,
): Promise<T> {
  const mine: Flying = { op, apply };
  const all = flying.get(projectId) ?? new Set();
  flying.set(projectId, all.add(mine));
  if (isPageLeaving()) park(projectId);
  try {
    const { rec, answer } = await run();
    noteWritesRecord(rec);
    return answer;
  } finally {
    all.delete(mine);
    if (all.size === 0) flying.delete(projectId);
    if (parked.has(projectId)) park(projectId);
  }
}

/** The card types saved whole (docs/specs/026-plan/item-types.md "Storage and sync"), already checked. */
export async function offlineWriteItemTypes(
  projectId: string,
  itemTypes: ItemTypeCatalogue | null,
): Promise<void> {
  const at = Date.now();
  const apply = (rec: OfflineProjectRecord) => withItemTypes(rec, itemTypes, at);
  await sendOfflineWrite(projectId, { kind: 'types', itemTypes, at }, apply, async () => {
    await offlineSaveItemTypes(projectId, itemTypes, at);
    return { rec: known?.id === projectId ? apply(known) : null, answer: undefined };
  });
}
