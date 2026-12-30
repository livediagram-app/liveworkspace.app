// The sheet store on the wire (docs/specs/029-sheets/sheet-store.md, blueprint sheet-store.md "Interfaces and
// contracts"). Sheet shapes come from @liveplanner/sheets; these are the request and response bodies. A sheet's
// cells travel as a list (a Map is not JSON).

import type {
  SheetCellJson,
  SheetJson,
  SheetLayout,
  SheetPerson,
  SheetWrite,
} from '@liveplanner/sheets';

export type {
  CellFormat,
  CellInput,
  SheetLayout,
  SheetPerson,
  SheetWrite,
} from '@liveplanner/sheets';

// One stored cell (its row id, column id, input and format; neither means "nothing") and a whole sheet, as JSON.
export type SheetCellDto = SheetCellJson;
export type SheetDto = SheetJson;

export type SheetsResponse = { sheets: SheetDto[] };

export type SheetResponse = { sheet: SheetDto };

// A plan's sheets for a public website's section (docs/specs/015-api/api.md "Sheet rows for a site"): the headings to
// map (GET /sheet-columns, never a row's value), and one sheet's rows holding only the columns asked for
// (GET /sheet-rows).
export type SiteSheetKind = 'text' | 'number' | 'currency' | 'date' | 'checkbox' | 'link' | 'image';
export type SiteSheetColumn = { id: string; label: string; kind: SiteSheetKind };
export type SiteSheet = { id: string; name: string; tabId: string; columns: SiteSheetColumn[] };
export type SiteSheetColumnsResponse = { sheets: SiteSheet[] };
export type SiteSheetRow = { id: string; group?: string; values: Record<string, string> };
export type SiteSheetRowsResponse = {
  columns: SiteSheetColumn[];
  rows: SiteSheetRow[];
  /** Every Group By value, in the order the sheet has them. */
  groups?: string[];
  /** How many rows matched, before the page was cut. */
  total: number;
};

// A new sheet: a blank one (layout made by the client), one filled (a CSV, a paste, a restore), or a copy of
// another of the project's sheets (`copyOf`, its cells copied on the server).
export type SheetCreateRequest = {
  id?: string;
  tabId: string;
  title: string;
  layout?: SheetLayout;
  cells?: SheetCellDto[];
  copyOf?: string;
  // The editor's undo of a sheet deleted with its element: a sheet still stored under `id` on the tab is kept (its
  // waiting delete cancelled) and answered as it is; otherwise it is made from the body, up to a whole sheet's cells.
  restore?: true;
};

// One write. `wid` is the client's id for it, echoed on the room op so the writer knows its own; `undo` marks an
// undo or redo (never refused for a title its own undo puts back).
// `unchecked`: an import, a card table's sync or a template's start, stored as it is (data-validation.md "Where values
// are checked"); like `undo`, it skips only the validation rules' check.
export type SheetWriteRequest = {
  write: SheetWrite;
  wid?: string;
  /** Names this write (a UUID): sent again under the same name, it changes nothing and is answered `again`. */
  sendId?: string;
  undo?: boolean;
  unchecked?: boolean;
  /** Worked out from the sheet at this rev: stored only while it is still that one, else refused `sheet_busy`. */
  atRev?: number;
};

// The write as it landed, the sheet's new rev, and the stored state of every cell it touched (a cell with no `i`
// and no `f` is gone). `again`: the write was taken before under its `sendId`, so nothing was changed now, `applied` and
// `cells` are empty and `rev` is the sheet's as it stands: read the sheet for what it holds.
export type SheetWriteResponse = {
  applied: SheetWrite;
  rev: number;
  cells: SheetCellDto[];
  again?: true;
};

export const SHEET_ERRORS = [
  'sheet_not_found',
  'sheet_exists',
  'sheet_busy',
  'sheet_title_taken',
  'sheet_full',
  'sheets_full',
  'sheet_too_large',
  'input_too_long',
  'formula_invalid',
  'format_invalid',
  'axis_id_invalid',
  'title_invalid',
  'merge_invalid',
  'filter_invalid',
  'write_too_large',
  'write_invalid',
  // A value a Reject validation rule refuses; a sheet past its rules' limit (data-validation.md).
  'value_invalid',
  'rules_full',
  'tab_not_found',
] as const;
export type SheetError = (typeof SHEET_ERRORS)[number];

// The room op for a sheet write (a system op: only the api sends it). `applied` with `at`/`by` is the write to
// apply in order at `rev`; `created`/`deleted` say a sheet came or went; `refetch` (a write too large to relay)
// asks clients to fetch the sheet.
export type SheetsRoomOp = {
  kind: 'sheets';
  sheetId: string;
  tabId: string;
  rev: number;
  applied?: SheetWrite;
  at?: number;
  by?: SheetPerson;
  // The write came through an API token (an agent acting for `by`): marked on `by`'s own screen too.
  agent?: true;
  wid?: string;
  created?: true;
  deleted?: true;
  refetch?: true;
};

// Someone's selection on a sheet (an ephemeral presence op, never stored): ids, so it follows rows that move.
export type SheetPresenceOp = {
  kind: 'sheet-presence';
  tabId: string;
  sheetId: string;
  ranges: { r1: string; c1: string; r2: string; c2: string }[] | null;
  editing: boolean;
};
