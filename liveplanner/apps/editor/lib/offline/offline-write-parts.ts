// An Offline project's card, sheet and card type writes as values, and the parts of its record they change (docs/specs/
// 006-project/offline-mode.md "The last edits as the page goes"). Reads no page events, so the record's store, which a
// server component reaches, may load it.
import { contentHash } from '@liveworkspace/workbench/lib/offline/unsaved-edits';
import type { SheetWriteRequest } from '@liveplanner/api-schema';
import type { ItemPerson, ItemTypeCatalogue, ItemWrite } from '@liveplanner/items';
import type { SheetPerson } from '@liveplanner/sheets';
import type { OfflineProjectRecord } from './offline-store';

/** A write as made, `at` the moment it was made: made again it gives the very same content. */
export type OfflineWriteOp =
  | { kind: 'items'; write: ItemWrite; ids: string[]; by: ItemPerson; at: number }
  | { kind: 'sheet'; sheetId: string; request: SheetWriteRequest; by: SheetPerson; at: number }
  // The card types, whole, as they were checked.
  | { kind: 'types'; itemTypes: ItemTypeCatalogue | null; at: number };

/** `over`: each card or sheet it changes (or the card types), as it was before it. */
export type KeptWrite = { op: OfflineWriteOp; over: Record<string, string> };

/** The parts of a record a write changes, by id. */
export const writeTouches = (op: OfflineWriteOp): string[] =>
  op.kind === 'items' ? op.ids : op.kind === 'sheet' ? [op.sheetId] : ['types'];

/** The record with these card types, already checked. */
export const withItemTypes = (
  rec: OfflineProjectRecord,
  itemTypes: ItemTypeCatalogue | null,
  at: number,
): OfflineProjectRecord => ({ ...rec, itemTypes, savedAt: Math.max(rec.savedAt, at) });

/** A part's content as a short text, '' for one the record has not. */
export function partHash(rec: OfflineProjectRecord, op: OfflineWriteOp, id: string): string {
  if (op.kind === 'types') return contentHash(rec.itemTypes ?? null);
  const all: readonly { id: string }[] = (op.kind === 'sheet' ? rec.sheets : rec.items) ?? [];
  const part = all.find((p) => p.id === id);
  return part ? contentHash(part) : '';
}
