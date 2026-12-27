// One sheet write put into an Offline project's record (docs/specs/029-sheets/sheet-store.md "Offline projects"):
// validated and applied as the api does.
import type { SheetWriteRequest } from '@liveplanner/api-schema';
import {
  applySheetWrite,
  sheetFromJson,
  sheetToJson,
  validateWrite,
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
