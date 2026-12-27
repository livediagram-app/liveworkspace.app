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
  PROJECT_SHEETS_MAX,
  cellKey,
  cellToJson,
  emptyLayout,
  makeSheetId,
  sheetFromJson,
  validateSheetCreate,
  type SheetJson,
  type SheetPerson,
} from '@liveplanner/sheets';
import { ApiError } from '../api/core';
import {
  offlineGetRecord,
  offlineUpdateRecord,
  serializeOfflineWrite,
  type OfflineProjectRecord,
} from './offline-store';
import { withSheetWrite } from './offline-sheet-write';
import { noteWritesRecord, sendOfflineWrite } from './offline-writes';

// Rewrite a live record's sheets in one transaction (offlineUpdateRecord): `change` answers the
// new sheet list and what the caller returns, or throws to write nothing.
async function updateSheets<T>(
  projectId: string,
  change: (sheets: SheetJson[]) => { sheets: SheetJson[] | null; answer: T },
): Promise<T> {
  let out = null as { answer: T } | null;
  let after: OfflineProjectRecord | null = null;
  await offlineUpdateRecord(projectId, (rec: OfflineProjectRecord | undefined) => {
    if (!rec || rec.trashedAt !== undefined) throw new ApiError('sheet write', 404, 'not_found');
    const next = change(rec.sheets ?? []);
    out = { answer: next.answer };
    after = next.sheets ? { ...rec, sheets: next.sheets } : rec;
    return next.sheets ? after : undefined;
  });
  noteWritesRecord(after);
  // The change ran (or threw): a resolved update always read the record.
  return out!.answer;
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
  create: SheetCreateRequest,
  by: SheetPerson,
): Promise<SheetJson> {
  return serializeOfflineWrite(async () => {
    const { sheet, wrote } = await updateSheets(projectId, (sheets) => {
      const id = create.id ?? makeSheetId();
      const stored = sheets.find((s) => s.id === id);
      // A restore (the editor's undo) of a sheet still here keeps it, as the api does.
      if (stored && create.restore && stored.tabId === create.tabId)
        return { sheets: null, answer: { sheet: stored, wrote: false } };
      if (stored) throw new ApiError('sheet create', 409, 'sheet_exists');
      const lower = create.title.toLowerCase();
      if (sheets.some((s) => s.tabId === create.tabId && s.title.toLowerCase() === lower))
        throw new ApiError('sheet create', 409, 'sheet_title_taken');
      if (sheets.length >= PROJECT_SHEETS_MAX)
        throw new ApiError('sheet create', 413, 'sheets_full');
      const now = Date.now();
      const source = create.copyOf ? sheets.find((s) => s.id === create.copyOf) : undefined;
      if (create.copyOf && !source) throw new ApiError('sheet create', 404, 'sheet_not_found');
      const made: SheetJson = {
        id,
        tabId: create.tabId,
        title: create.title,
        layout: source?.layout ?? create.layout ?? emptyLayout(),
        cells: source?.cells ?? create.cells ?? [],
        rev: 0,
        createdAt: now,
        updatedAt: now,
        updatedBy: by,
      };
      const check = validateSheetCreate(sheetFromJson(made));
      if (!check.ok)
        throw new ApiError('sheet create', check.error === 'sheet_full' ? 413 : 400, check.error);
      return { sheets: [...sheets, made], answer: { sheet: made, wrote: true } };
    });
    if (wrote) debugLog('[sheets] sheets.offline.write', { kind: 'create' });
    return sheet;
  });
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
    serializeOfflineWrite(async () => {
      let made: ReturnType<typeof withSheetWrite> | undefined;
      await offlineUpdateRecord(
        projectId,
        (rec) => (made = withSheetWrite(rec, sheetId, request, by, at)).rec,
      );
      return made!;
    }),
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
  return serializeOfflineWrite(() =>
    updateSheets(projectId, (sheets) => {
      if (!sheets.some((s) => s.id === sheetId))
        throw new ApiError('sheet delete', 404, 'sheet_not_found');
      return { sheets: sheets.filter((s) => s.id !== sheetId), answer: undefined };
    }),
  );
}
