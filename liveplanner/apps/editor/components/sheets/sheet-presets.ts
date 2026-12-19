// Configure Sheet's presets (docs/specs/026-plan/configure.md "Sheet presets"): six set-ups a sheet is often used as,
// each a mix of the cog's own settings (gridlines, headers, cell size, freeze) and nothing else. Applying one is one
// layout write, so one undo step; it never touches a cell, a rule or a column. The header row is read from the sheet,
// so a template's (row 4, under its title and subtitle) is frozen through rather than its title.
import {
  SHEET_FREEZE_COLS_MAX,
  SHEET_FREEZE_ROWS_MAX,
  cellSizeDefaults,
  cellSizeOf,
  splitCellKey,
  type Cell,
  type SheetCellSize,
  type SheetLayout,
  type SheetWrite,
} from '@liveplanner/sheets';

export const SHEET_PRESET_IDS = [
  'simple-list',
  'tracker',
  'budget',
  'inventory',
  'roomy-entry',
  'clean-page',
] as const;
export type SheetPresetId = (typeof SHEET_PRESET_IDS)[number];

type Shape = {
  size: SheetCellSize;
  grid: boolean;
  headers: boolean;
  // Freeze through the header row, or nothing.
  freezeHeader: boolean;
  cols: number;
};

const SHAPES: Record<SheetPresetId, { title: string; detail: string } & Shape> = {
  'simple-list': {
    title: 'Simple List',
    detail: 'Default cells with gridlines and headers, the header row frozen.',
    size: 'default',
    grid: true,
    headers: true,
    freezeHeader: true,
    cols: 0,
  },
  tracker: {
    title: 'Tracker',
    detail:
      'Compact cells, the header row and the first column frozen, so each task keeps its name.',
    size: 'compact',
    grid: true,
    headers: true,
    freezeHeader: true,
    cols: 1,
  },
  budget: {
    title: 'Budget',
    detail: 'A clean page of figures: no gridlines or headers, the header row frozen.',
    size: 'default',
    grid: false,
    headers: false,
    freezeHeader: true,
    cols: 0,
  },
  inventory: {
    title: 'Inventory',
    detail: 'Compact cells, the header row and two columns frozen, for a code and a name.',
    size: 'compact',
    grid: true,
    headers: true,
    freezeHeader: true,
    cols: 2,
  },
  'roomy-entry': {
    title: 'Roomy Entry',
    detail: 'Roomy cells to type into, the header row frozen.',
    size: 'roomy',
    grid: true,
    headers: true,
    freezeHeader: true,
    cols: 0,
  },
  'clean-page': {
    title: 'Clean Page',
    detail: 'Roomy cells, no gridlines or headers, nothing frozen: it reads as a page.',
    size: 'roomy',
    grid: false,
    headers: false,
    freezeHeader: false,
    cols: 0,
  },
};

export interface SheetPreset {
  id: SheetPresetId;
  title: string;
  detail: string;
  // Why it suits this sheet ("Your header is row 4"), when there is a reason.
  reason?: string;
  // Whether the sheet is set up this way now.
  active: boolean;
  // The one write that sets it up so.
  write: SheetWrite;
}

const filled = (cell: Cell): boolean => {
  const input = cell.input;
  if (!input) return false;
  return !('s' in input) || input.s.trim() !== '';
};

// How far to look for the header: a template's sits on row 4 under its title, subtitle and gap.
const HEADER_SCAN = 10;

/** The sheet's header row as a count of rows to freeze through: the first of its top ten rows with two or more filled
 * cells and a filled row under it, else 1. */
export function headerRows(layout: SheetLayout, cells: ReadonlyMap<string, Cell>): number {
  const index = new Map<string, number>();
  layout.rows.slice(0, HEADER_SCAN + 1).forEach((id, i) => index.set(id, i));
  const counts = new Array<number>(HEADER_SCAN + 1).fill(0);
  for (const [key, cell] of cells) {
    const at = index.get(splitCellKey(key).r);
    if (at !== undefined && filled(cell)) counts[at]!++;
  }
  for (let r = 0; r < HEADER_SCAN; r++) if (counts[r]! >= 2 && counts[r + 1]! >= 1) return r + 1;
  return 1;
}

/** The presets, in their fixed order, each marked when the sheet is set up as it says. */
export function sheetPresets(layout: SheetLayout, cells: ReadonlyMap<string, Cell>): SheetPreset[] {
  const header = headerRows(layout, cells);
  // Within the freeze limits, and never the whole sheet.
  const rowsMost = Math.max(0, Math.min(SHEET_FREEZE_ROWS_MAX, layout.rows.length - 1));
  const colsMost = Math.max(0, Math.min(SHEET_FREEZE_COLS_MAX, layout.cols.length - 1));
  const size = cellSizeOf(layout);
  const grid = layout.showGrid !== false;
  const headers = layout.showHeaders !== false;
  const frozenRows = layout.frozenRows ?? 0;
  const frozenCols = layout.frozenCols ?? 0;
  return SHEET_PRESET_IDS.map((id) => {
    const s = SHAPES[id];
    const rows = Math.min(s.freezeHeader ? header : 0, rowsMost);
    const cols = Math.min(s.cols, colsMost);
    return {
      id,
      title: s.title,
      detail: s.detail,
      ...(s.freezeHeader && header > 1 ? { reason: `Your header is row ${header}` } : {}),
      active:
        size === s.size &&
        grid === s.grid &&
        headers === s.headers &&
        frozenRows === rows &&
        frozenCols === cols,
      write: {
        kind: 'layout',
        changes: [
          { k: 'options', showGrid: s.grid, showHeaders: s.headers, ...cellSizeDefaults(s.size) },
          { k: 'freeze', rows, cols },
        ],
      },
    };
  });
}
