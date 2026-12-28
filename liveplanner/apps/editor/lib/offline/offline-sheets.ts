// An offline project's sheet store (docs/specs/029-sheets/sheet-store.md "Offline projects"): the sheets live in
// the project's own record, and every write is the same pure transition the api applies (@liveplanner/sheets
// applySheetWrite), validated the same way, serialised with the record's other writes. Loaded only for an offline
// project (lib/api/sheets.ts), as it carries the engine.

import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import type {
  SheetCreateRequest,
  SheetWriteRequest,
  SheetWriteResponse,
} from '@liveplanner/api-schema';
import {
  cellKey,
  cellToJson,
  emptyLayout,
  makeSheetId,
  type SheetJson,
  type SheetPerson,
} from '@liveplanner/sheets';
import {
  offlineGetRecord,
  offlineUpdateRecord,
  serializeOfflineWrite,
  type OfflineProjectRecord,
} from './offline-store';
import { withNewSheet, withoutSheet, withSheetWrite } from './offline-sheet-write';
import { noteWritesRecord, sendOfflineWrite } from './offline-writes';

// One change to a live record, in one transaction: `change` answers the record with it in, or throws to write nothing.
function written<T extends { rec: OfflineProjectRecord }>(
  projectId: string,
  change: (rec: OfflineProjectRecord | undefined) => T,
): Promise<T> {
  return serializeOfflineWrite(async () => {
    let made: T | undefined;
    await offlineUpdateRecord(projectId, (stored) => {
      made = change(stored);
      return made.rec === stored ? undefined : made.rec;
    });
    // The change ran (or threw): a resolved update always read the record.
    return made!;
  });
}

export async function offlineFetchSheets(
  projectId: string,
  which: { tabId: string } | { ids: readonly string[] } | null,
): Promise<SheetJson[]> {
  const rec = await offlineGetRecord(projectId);
  noteWritesRecord(rec);
  const sheets = rec?.sheets ?? [];
  if (!which) return sheets;
  if ('tabId' in which) return sheets.filter((s) => s.tabId === which.tabId);
  const ids = new Set(which.ids);
  return sheets.filter((s) => ids.has(s.id));
}

export async function offlineCreateSheet(
  projectId: string,
  request: SheetCreateRequest,
  by: SheetPerson,
): Promise<SheetJson> {
  // Its ids chosen once, so it is the same sheet if it is made again (offline-writes.ts).
  const create = {
    ...request,
    id: request.id ?? makeSheetId(),
    layout: request.layout ?? emptyLayout(),
  };
  const at = Date.now();
  const sheet = await sendOfflineWrite(
    projectId,
    { kind: 'new-sheet', create, by, at },
    (rec) => withNewSheet(rec, create, by, at).rec,
    () => written(projectId, (rec) => withNewSheet(rec, create, by, at)),
  );
  debugLog('[sheets] sheets.offline.write', { kind: 'create' });
  return sheet;
}

export async function offlineWriteSheet(
  projectId: string,
  sheetId: string,
  request: SheetWriteRequest,
  by: SheetPerson,
): Promise<SheetWriteResponse> {
  const at = Date.now();
  const op = { kind: 'sheet', sheetId, request, by, at } as const;
  const apply = (rec: OfflineProjectRecord) => withSheetWrite(rec, sheetId, request, by, at).rec;
  const landed = await sendOfflineWrite(projectId, op, apply, () =>
    written(projectId, (rec) => withSheetWrite(rec, sheetId, request, by, at)),
  );
  debugLog('[sheets] sheets.offline.write', { kind: request.write.kind });
  const applied = landed.applied;
  const keys = applied.kind === 'title' ? [] : (applied.cells ?? []).map((c) => cellKey(c.r, c.c));
  return {
    applied,
    rev: landed.sheet.rev,
    cells: keys.map((k) => cellToJson(k, landed.sheet.cells.get(k))),
  };
}

// An offline project has no reference index: the editor deletes a sheet with its element only once it has found
// nothing else references it (sheet-references.ts), so a delete when unreferenced deletes at once.
export async function offlineDeleteSheet(projectId: string, sheetId: string): Promise<void> {
  const apply = (rec: OfflineProjectRecord | undefined) => withoutSheet(rec, sheetId);
  await sendOfflineWrite(projectId, { kind: 'no-sheet', sheetId }, apply, () =>
    written(projectId, (rec) => ({ rec: apply(rec), answer: undefined })),
  );
}
