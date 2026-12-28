// An Offline project's card, sheet and card type writes as values, and the parts of its record they change (docs/specs/
// 006-project/offline-mode.md "The last edits as the page goes"). Reads no page events, so the record's store, which a
// server component reaches, may load it.
import { contentHash } from '@liveworkspace/workbench/lib/offline/unsaved-edits';
import type { SheetWriteRequest } from '@liveplanner/api-schema';
import type { ItemPerson, ItemTypeCatalogue, ItemWrite } from '@liveplanner/items';
import type { SheetPerson } from '@liveplanner/sheets';
import type { ThreadAction, ThreadWriter } from '../api/card-threads';
import type { OfflineProjectRecord } from './offline-store';
import type { MadeSheet } from './offline-sheet-write';
import { recordThreads, type ThreadMade } from './offline-thread-write';

/** A write as made, `at` the moment it was made: made again it gives the very same content. */
export type OfflineWriteOp =
  | { kind: 'items'; write: ItemWrite; ids: string[]; by: ItemPerson; at: number }
  | { kind: 'sheet'; sheetId: string; request: SheetWriteRequest; by: SheetPerson; at: number }
  | { kind: 'new-sheet'; create: MadeSheet; by: SheetPerson; at: number }
  | { kind: 'no-sheet'; sheetId: string }
  | { kind: 'thread'; action: ThreadAction; who: ThreadWriter; made: ThreadMade }
  // The card types, whole, as they were checked.
  | { kind: 'types'; itemTypes: ItemTypeCatalogue | null; at: number };

/** `over`: each card, sheet or thread it changes (or the card types), as it was before it. */
export type KeptWrite = { op: OfflineWriteOp; over: Record<string, string> };

/** The parts of a record a write changes, by id. */
export function writeTouches(op: OfflineWriteOp): string[] {
  switch (op.kind) {
    case 'items':
      return op.ids;
    case 'sheet':
    case 'no-sheet':
      return [op.sheetId];
    case 'new-sheet':
      return [op.create.id];
    case 'thread':
      return [op.action.kind === 'start' ? op.made.threadId : op.action.threadId];
    case 'types':
      return ['types'];
  }
}

/** The record with these card types, already checked. */
export const withItemTypes = (
  rec: OfflineProjectRecord,
  itemTypes: ItemTypeCatalogue | null,
  at: number,
): OfflineProjectRecord => ({ ...rec, itemTypes, savedAt: Math.max(rec.savedAt, at) });

/** A part's content as a short text, '' for one the record has not. */
export function partHash(rec: OfflineProjectRecord, op: OfflineWriteOp, id: string): string {
  if (op.kind === 'types') return contentHash(rec.itemTypes ?? null);
  const all: readonly { id: string }[] =
    (op.kind === 'items' ? rec.items : op.kind === 'thread' ? recordThreads(rec) : rec.sheets) ??
    [];
  const part = all.find((p) => p.id === id);
  return part ? contentHash(part) : '';
}
