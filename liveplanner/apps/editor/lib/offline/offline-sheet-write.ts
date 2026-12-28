// A sheet made, written or deleted in an Offline project's record (docs/specs/029-sheets/sheet-store.md "Offline projects"):
// validated and applied as the api does.
import type { SheetCreateRequest, SheetWriteRequest } from '@liveplanner/api-schema';
import {
  PROJECT_SHEETS_MAX,
  applySheetWrite,
  sheetFromJson,
  sheetToJson,
  validateSheetCreate,
  validateWrite,
  type SheetJson,
  type SheetPerson,
} from '@liveplanner/sheets';
import { ApiError } from '../api/core';
import type { OfflineProjectRecord } from './offline-store';

/** The record with a sheet write in it, made at `now`. Throws what the api answers. */
export function withSheetWrite(
  rec: OfflineProjectRecord | undefined,
  sheetId: string,
  request: SheetWriteRequest,
  by: SheetPerson,
  now: number,
): { rec: OfflineProjectRecord; answer: ReturnType<typeof applySheetWrite> } {
  if (!rec || rec.trashedAt !== undefined) throw new ApiError('sheet write', 404, 'not_found');
  const write = request.write;
  const sheets = rec.sheets ?? [];
  const at = sheets.findIndex((s) => s.id === sheetId);
  if (at < 0) throw new ApiError('sheet write', 404, 'sheet_not_found');
  const sheet = sheetFromJson(sheets[at]!);
  if (write.kind === 'title') {
    const lower = write.title.trim().toLowerCase();
    if (
      sheets.some(
        (s) => s.id !== sheetId && s.tabId === sheet.tabId && s.title.toLowerCase() === lower,
      )
    )
      throw new ApiError('sheet write', 409, 'sheet_title_taken');
  }
  // As the api: validation rules unless an undo or a write stored as it is (data-validation.md).
  const check = validateWrite(sheet, write, { checkRules: !request.undo && !request.unchecked });
  if (!check.ok)
    throw new ApiError('sheet write', check.error === 'sheet_full' ? 413 : 400, check.error);
  const answer = applySheetWrite(
    sheet,
    write.kind === 'title' ? { ...write, title: write.title.trim() } : write,
    { now, by },
  );
  const next = sheetToJson(answer.sheet);
  return { rec: { ...rec, sheets: sheets.map((s, i) => (i === at ? next : s)) }, answer };
}

/** A sheet to make, its id and layout already chosen: made again it is the same sheet. */
export type MadeSheet = SheetCreateRequest & { id: string; layout: SheetJson['layout'] };

/** The record with a new sheet in it, made at `now`; as it was for a restore of a sheet still here, as on the api.
 *  Throws what the api answers. */
export function withNewSheet(
  rec: OfflineProjectRecord | undefined,
  create: MadeSheet,
  by: SheetPerson,
  now: number,
): { rec: OfflineProjectRecord; answer: SheetJson } {
  if (!rec || rec.trashedAt !== undefined) throw new ApiError('sheet write', 404, 'not_found');
  const sheets = rec.sheets ?? [];
  const { id } = create;
  const stored = sheets.find((s) => s.id === id);
  // A restore (the editor's undo) of a sheet still here keeps it, as the api does.
  if (stored && create.restore && stored.tabId === create.tabId) return { rec, answer: stored };
  if (stored) throw new ApiError('sheet create', 409, 'sheet_exists');
  const lower = create.title.toLowerCase();
  if (sheets.some((s) => s.tabId === create.tabId && s.title.toLowerCase() === lower))
    throw new ApiError('sheet create', 409, 'sheet_title_taken');
  if (sheets.length >= PROJECT_SHEETS_MAX) throw new ApiError('sheet create', 413, 'sheets_full');
  const source = create.copyOf ? sheets.find((s) => s.id === create.copyOf) : undefined;
  if (create.copyOf && !source) throw new ApiError('sheet create', 404, 'sheet_not_found');
  const made: SheetJson = {
    id,
    tabId: create.tabId,
    title: create.title,
    layout: source?.layout ?? create.layout,
    cells: source?.cells ?? create.cells ?? [],
    rev: 0,
    createdAt: now,
    updatedAt: now,
    updatedBy: by,
  };
  const check = validateSheetCreate(sheetFromJson(made));
  if (!check.ok)
    throw new ApiError('sheet create', check.error === 'sheet_full' ? 413 : 400, check.error);
  return { rec: { ...rec, sheets: [...sheets, made] }, answer: made };
}

/** The record without a sheet. Throws what the api answers. */
export function withoutSheet(
  rec: OfflineProjectRecord | undefined,
  sheetId: string,
): OfflineProjectRecord {
  if (!rec || rec.trashedAt !== undefined) throw new ApiError('sheet write', 404, 'not_found');
  const sheets = rec.sheets ?? [];
  if (!sheets.some((s) => s.id === sheetId))
    throw new ApiError('sheet delete', 404, 'sheet_not_found');
  return { ...rec, sheets: sheets.filter((s) => s.id !== sheetId) };
}
