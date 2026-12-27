// Paste (docs/specs/029-sheets/sheet.md "Clipboard"): the sheet's own cells (formulas shifted by the distance
// moved), cut cells moved (and every formula on the tab pointing at them following), and HTML or text from
// elsewhere read as if typed. A paste past the grid grows it, up to its limits, and says when it was cut.
import type { GridRange } from './address';
import type { Rand } from './ids';
import { makeAxisIds } from './ids';
import { SHEET_COLS_MAX, SHEET_ROWS_MAX } from './limits';
import { layoutIndex } from './layout';
import {
  cellKey,
  type CellFormat,
  type CellInput,
  type Sheet,
  type SheetLayout,
  type StoredRef,
} from './sheet';
import { compileFormula, mapFormulaRefs, shiftForCopy, type SheetsCtx } from './formula/stored';
import { readTypedInput } from './typed-input';
import { formatReplacing } from './format';
import { overMerges } from './merge-guards';
import { NONE_LEFT_OUT, shownRows, shownRowsFrom, type LeftOut } from './shown-rows';
import type { PastedCell, SheetClip } from './clipboard';
import type { CellChange, LayoutChange, SheetWrite } from './store';
import type { Workbook } from './engine/workbook';
import type { Edit } from './commands';

export type PasteMode = 'all' | 'values' | 'formats';

export type PasteResult = { edits: Edit[]; range: GridRange; truncated: boolean };

// The rows and columns the paste needs added at the end, and the target box cut to the limits.
function grow(sheet: Sheet, at: { r: number; c: number }, rows: number, cols: number, rand: Rand) {
  const needRows = Math.max(0, at.r + rows - sheet.layout.rows.length);
  const needCols = Math.max(0, at.c + cols - sheet.layout.cols.length);
  const addRows = Math.min(needRows, SHEET_ROWS_MAX - sheet.layout.rows.length);
  const addCols = Math.min(needCols, SHEET_COLS_MAX - sheet.layout.cols.length);
  const changes: LayoutChange[] = [];
  let rowIds = sheet.layout.rows;
  let colIds = sheet.layout.cols;
  if (addRows > 0) {
    const ids = makeAxisIds(addRows, rand, new Set(rowIds));
    changes.push({ k: 'insertRows', after: rowIds[rowIds.length - 1] ?? null, ids });
    rowIds = [...rowIds, ...ids];
  }
  if (addCols > 0) {
    const ids = makeAxisIds(addCols, rand, new Set(colIds));
    changes.push({ k: 'insertCols', after: colIds[colIds.length - 1] ?? null, ids });
    colIds = [...colIds, ...ids];
  }
  return { changes, rowIds, colIds, truncated: addRows < needRows || addCols < needCols };
}

// The rows a copied block lands on, each the next one a filter shows, repeated to fill the selection's shown rows; and
// what the grid needs added to hold them.
function landing(
  sheet: Sheet,
  sel: GridRange,
  rows: number,
  cols: number,
  rand: Rand,
  out: LeftOut,
) {
  const shown = shownRows(sheet.layout, sel.r1, sel.r2, out).length;
  const size = tiles({ ...sel, r2: sel.r1 + Math.max(1, shown) - 1 }, rows, cols);
  const at = shownRowsFrom(sheet.layout, sel.r1, size.rows, out);
  const height = at[at.length - 1]! - sel.r1 + 1;
  return { size, at, height, g: grow(sheet, { r: sel.r1, c: sel.c1 }, height, size.cols, rand) };
}

// The cells a paste filled, selected after it: cut at the grid's end when the paste was, so the selection never
// reaches past the sheet's last row or column.
function landed(
  r: number,
  c: number,
  rows: number,
  cols: number,
  g: { rowIds: readonly string[]; colIds: readonly string[] },
): GridRange {
  return {
    r1: r,
    c1: c,
    r2: Math.min(r + rows, g.rowIds.length) - 1,
    c2: Math.min(c + cols, g.colIds.length) - 1,
  };
}

// How many times the copied block repeats to fill the selection (a whole multiple of it), else once.
function tiles(sel: GridRange, rows: number, cols: number): { rows: number; cols: number } {
  const h = sel.r2 - sel.r1 + 1;
  const w = sel.c2 - sel.c1 + 1;
  const tileRows = h > rows && h % rows === 0 ? h : rows;
  const tileCols = w > cols && w % cols === 0 ? w : cols;
  return { rows: tileRows, cols: tileCols };
}

// `fill`: one cell's input repeated over the selection. A block's values over a merge take it apart, so each shows.
function write(
  layout: SheetLayout,
  changes: LayoutChange[],
  all: CellChange[],
  fill = false,
): SheetWrite {
  const { cells, apart } = overMerges(layout, all, fill);
  const shape = [...changes, ...apart.map((range) => ({ k: 'unmerge' as const, range }))];
  return shape.length ? { kind: 'layout', changes: shape, cells } : { kind: 'cells', cells };
}

// What Paste Values Only puts in a cell: the value the copied cell held, as it is (sheet.md "Clipboard"); what it
// showed, read as typed, only for a clip that carries no values (or one whose value is malformed).
function pastedValue(
  clip: SheetClip,
  i: number,
  j: number,
  locale: string,
  ctx: ReturnType<Workbook['ctxFor']>,
): CellInput | null {
  const v = clip.raw?.[i]?.[j];
  if (v === null) return null;
  if (typeof v === 'number' && Number.isFinite(v)) return { n: v };
  if (typeof v === 'boolean') return { b: v };
  if (typeof v === 'string') return v === '' ? null : { s: v };
  const read = readTypedInput(clip.values[i]?.[j] ?? '', locale, ctx, false);
  return read.kind === 'value' ? read.input : null;
}

// Where a clip from another tab or project reads its formulas (`clip.formulas`, as typed): a grid as large as a
// sheet may be, so every reference keeps its place, beside the destination tab's sheets, so a reference to another
// sheet reads the sheet of that title here (docs/specs/029-sheets/sheet.md "Clipboard").
function foreignSource(sheetId: string, to: SheetsCtx): SheetsCtx {
  const layout = {
    rows: Array.from({ length: SHEET_ROWS_MAX }, (_, i) => `r${i}`),
    cols: Array.from({ length: SHEET_COLS_MAX }, (_, i) => `c${i}`),
  };
  return { ...to, own: { id: sheetId, title: '', layout } };
}

// Where a clip's row or column `i` is now: by its id, wherever its line has gone since the copy (undefined once
// deleted); by position for a clip without ids.
function lineNow(ids: readonly string[] | undefined, at: number, now: ReadonlyMap<string, number>) {
  return (i: number): number | undefined => (ids ? now.get(ids[i] ?? '') : at + i);
}

// The sheet's own cells, copied (not cut): formulas shift by the distance moved; Paste Values Only puts the
// values as they show, typed; Paste Formatting Only, formats.
export function pasteClip(
  wb: Workbook,
  sheetId: string,
  sel: GridRange,
  clip: SheetClip,
  mode: PasteMode,
  rand: Rand = Math.random,
  out: LeftOut = NONE_LEFT_OUT,
): PasteResult | null {
  const sheet = wb.sheet(sheetId);
  if (!sheet) return null;
  const { size, at, height, g } = landing(sheet, sel, clip.rows, clip.cols, rand, out);
  const to = wb.ctxFor(sheetId);
  // Copied on another tab or in another project: its row and column ids are not this tab's.
  const src = wb.sheet(clip.from.sheetId);
  let foreign: SheetsCtx | null = null;
  const from = wb.ctxFor(clip.from.sheetId);
  const ix = src && layoutIndex(src.layout);
  const rowNow = ix && lineNow(clip.from.rowIds, clip.from.r, ix.rowPos);
  const colNow = ix && lineNow(clip.from.colIds, clip.from.c, ix.colPos);
  // The destination's layout after growing, so a formula shifted onto a new row encodes against it.
  const toCtx = g.changes.length
    ? { ...to, own: { ...to.own, layout: { ...to.own.layout, rows: g.rowIds, cols: g.colIds } } }
    : to;
  const rowWas = (i: number) => clip.from.rowsAt?.[i] ?? clip.from.r + i;
  const cells: CellChange[] = [];
  for (let i = 0; i < size.rows; i++)
    for (let j = 0; j < size.cols; j++) {
      const r = at[i]!;
      const c = sel.c1 + j;
      const rowId = g.rowIds[r];
      const colId = g.colIds[c];
      if (!rowId || !colId) continue;
      const ci = i % clip.rows;
      const cj = j % clip.cols;
      const cell = clip.cells[ci]![cj];
      const ch: CellChange = { r: rowId, c: colId };
      if (mode === 'values') {
        ch.i = pastedValue(clip, ci, cj, wb.locale, to);
      } else if (mode === 'all') {
        const input = cell?.input;
        const atRow = rowNow?.(ci);
        const atCol = colNow?.(cj);
        const typed = clip.formulas?.[ci]?.[cj];
        if (typed && (atRow === undefined || atCol === undefined)) {
          // No longer on this tab (another tab's or project's cells, or its line deleted since): read as typed.
          foreign ??= foreignSource(clip.from.sheetId, to);
          const compiled = compileFormula(typed, foreign);
          ch.i = compiled.ok
            ? {
                f: shiftForCopy(
                  compiled.formula,
                  r - rowWas(ci),
                  c - (clip.from.c + cj),
                  foreign,
                  toCtx,
                ),
              }
            : (input ?? null);
        } else if (input && 'f' in input) {
          const dr = r - (atRow ?? rowWas(ci));
          const dc = c - (atCol ?? clip.from.c + cj);
          ch.i = { f: shiftForCopy(input.f, dr, dc, from, toCtx) };
        } else ch.i = input ?? null;
      }
      if (mode !== 'values')
        ch.f = formatReplacing(sheet.cells.get(cellKey(rowId, colId))?.format, cell?.format);
      cells.push(ch);
    }
  return {
    edits: [{ sheetId, write: write(sheet.layout, g.changes, cells, clip.rows * clip.cols === 1) }],
    range: landed(sel.r1, sel.c1, height, size.cols, g),
    truncated: g.truncated,
  };
}

// Where a move takes a reference into its own sheet, given the grid as the move leaves it: the reference itself when
// it does not move, null when its cells are gone (#REF!).
export type RefMove = (
  ref: StoredRef,
  grid: { rowIds: readonly string[]; colIds: readonly string[] },
) => StoredRef | null;

// Whether a cut pasted at `at` would land on a filled cell in a row a filter leaves out (`out`), one the cut does not
// itself take: it would be lost unseen.
export function cutLandsUnseen(
  wb: Workbook,
  sheetId: string,
  at: { r: number; c: number },
  clip: Pick<SheetClip, 'from' | 'rows' | 'cols'>,
  out: LeftOut,
): boolean {
  const sheet = wb.sheet(sheetId);
  if (!sheet || out.size === 0) return false;
  const { from } = clip;
  const own = from.sheetId === sheetId;
  const takenRows = new Set(from.rowIds);
  const takenCols = new Set(from.colIds);
  for (let r = at.r; r < at.r + clip.rows; r++) {
    const rowId = sheet.layout.rows[r];
    if (!rowId || !out.has(rowId)) continue;
    for (let c = at.c; c < at.c + clip.cols; c++) {
      const colId = sheet.layout.cols[c];
      if (!colId || !sheet.cells.has(cellKey(rowId, colId))) continue;
      if (!(own && takenRows.has(rowId) && takenCols.has(colId))) return true;
    }
  }
  return false;
}

// Cut cells pasted: they move (no shift), their old place empties, and every formula on the tab that read a moved
// cell (or a range wholly inside the moved block) reads it at its new place. A formula the move lands on, or one in
// `gone` (cells the caller clears with the move), is not followed: it would be written back over what took its place.
// `refMove` takes the place of that rule for references (commands-shift.ts, where ranges grow and shrink).
export function pasteCut(
  wb: Workbook,
  sheetId: string,
  at: { r: number; c: number },
  clip: Pick<SheetClip, 'from' | 'rows' | 'cols'>,
  rand: Rand = Math.random,
  { gone, refMove }: { gone?: ReadonlySet<string>; refMove?: RefMove } = {},
): PasteResult | null {
  const fromId = clip.from.sheetId;
  const src = wb.sheet(fromId);
  const dest = wb.sheet(sheetId);
  if (!src || !dest) return null;
  const g = grow(dest, at, clip.rows, clip.cols, rand);
  // Old ids -> new ids, cell by cell.
  const moved = new Map<string, { r: string; c: string }>();
  const ix = layoutIndex(src.layout);
  const rowNow = lineNow(clip.from.rowIds, clip.from.r, ix.rowPos);
  const colNow = lineNow(clip.from.colIds, clip.from.c, ix.colPos);
  for (let i = 0; i < clip.rows; i++)
    for (let j = 0; j < clip.cols; j++) {
      const a = { r: src.layout.rows[rowNow(i) ?? -1], c: src.layout.cols[colNow(j) ?? -1] };
      const b = { r: g.rowIds[at.r + i], c: g.colIds[at.c + j] };
      if (a.r && a.c && b.r && b.c) moved.set(cellKey(a.r, a.c), { r: b.r, c: b.c });
    }
  const byCell: RefMove = (ref) => {
    if (ref.r1 === undefined || ref.c1 === undefined) return ref;
    const a = moved.get(cellKey(ref.r1, ref.c1));
    if (!a) return ref;
    if (ref.r2 === undefined && ref.c2 === undefined) return { ...ref, r1: a.r, c1: a.c };
    if (ref.r2 === undefined || ref.c2 === undefined) return ref;
    const b = moved.get(cellKey(ref.r2, ref.c2));
    return b ? { ...ref, r1: a.r, c1: a.c, r2: b.r, c2: b.c } : ref;
  };
  const move = refMove ?? byCell;
  // A formula's reference after the move, for one written on `ownId` that ends up on `newOwnId`: a formula cut to
  // another sheet goes on reading the cells it read, by their sheet.
  const follow = (ref: StoredRef, ownId: string, newOwnId = ownId): StoredRef | null => {
    if (ref.st !== undefined) return ref;
    const target = ref.s ?? ownId;
    const next = target === fromId ? move(ref, g) : ref;
    if (!next) return null;
    const on = next === ref ? target : sheetId;
    const s = on === newOwnId ? undefined : on;
    if (next === ref && s === ref.s) return ref;
    const { s: _was, ...parts } = next;
    return s === undefined ? parts : { ...parts, s };
  };
  const bySheet = new Map<string, CellChange[]>();
  // Appended in place: copying the list per cell made a 10,000-cell cut quadratic (about 390 ms).
  const push = (id: string, ch: CellChange) => {
    const list = bySheet.get(id);
    if (list) list.push(ch);
    else bySheet.set(id, [ch]);
  };
  // Clear the old place (unless the new place covers it), then put the moved cells down.
  const landsOn = new Set([...moved.values()].map((x) => cellKey(x.r, x.c)));
  for (const key of moved.keys())
    if (!(fromId === sheetId && landsOn.has(key))) {
      const [r, c] = key.split(':') as [string, string];
      push(fromId, { r, c, i: null, f: null });
    }
  for (const [key, to] of moved) {
    const cell = src.cells.get(key);
    const input = cell?.input;
    const i =
      input && 'f' in input
        ? { f: mapFormulaRefs(input.f, (ref) => follow(ref, fromId, sheetId)) }
        : (input ?? null);
    // Over the landing cell's own format (a moved-from cell landed on keeps its own until it is replaced).
    const under = dest.cells.get(cellKey(to.r, to.c))?.format;
    push(sheetId, { r: to.r, c: to.c, i, f: formatReplacing(under, cell?.format) });
  }
  // Formulas elsewhere on the tab that read the moved cells.
  for (const sheet of wb.sheetList()) {
    for (const [key, cell] of sheet.cells) {
      if (sheet.id === fromId && moved.has(key)) continue;
      if (sheet.id === sheetId && (landsOn.has(key) || gone?.has(key))) continue;
      const input = cell.input;
      if (!input || !('f' in input)) continue;
      const next = mapFormulaRefs(input.f, (ref) => follow(ref, sheet.id));
      if (next === input.f) continue;
      const [r, c] = key.split(':') as [string, string];
      push(sheet.id, { r, c, i: { f: next } });
    }
  }
  const edits: Edit[] = [];
  for (const [id, cells] of bySheet)
    edits.push({
      sheetId: id,
      write: write(wb.sheet(id)!.layout, id === sheetId ? g.changes : [], cells),
    });
  if (!bySheet.has(sheetId) && g.changes.length)
    edits.push({ sheetId, write: { kind: 'layout', changes: g.changes } });
  return {
    edits,
    range: landed(at.r, at.c, clip.rows, clip.cols, g),
    truncated: g.truncated,
  };
}

// HTML or text from elsewhere (Google Sheets, Excel, a web page): each value read as if typed, with the formats
// the HTML carried. `fresh`: the cells are cleared with it (Import CSV replacing the sheet), so none is read by the
// format it had.
export function pasteExternal(
  wb: Workbook,
  sheetId: string,
  sel: GridRange,
  rows: readonly (readonly (PastedCell | string)[])[],
  mode: PasteMode,
  rand: Rand = Math.random,
  out: LeftOut = NONE_LEFT_OUT,
  fresh = false,
): PasteResult | null {
  const sheet = wb.sheet(sheetId);
  if (!sheet || rows.length === 0) return null;
  // A loop, not a spread: a pasted file can have more rows than a spread call takes.
  const width = rows.reduce((w, r) => Math.max(w, r.length), 0);
  const { size, at, height, g } = landing(sheet, sel, rows.length, width, rand, out);
  const ctx = wb.ctxFor(sheetId);
  const toCtx = g.changes.length
    ? { ...ctx, own: { ...ctx.own, layout: { ...ctx.own.layout, rows: g.rowIds, cols: g.colIds } } }
    : ctx;
  const cells: CellChange[] = [];
  for (let i = 0; i < size.rows; i++)
    for (let j = 0; j < size.cols; j++) {
      const rowId = g.rowIds[at[i]!];
      const colId = g.colIds[sel.c1 + j];
      if (!rowId || !colId) continue;
      const raw = rows[i % rows.length]![j % width];
      const cell: PastedCell = typeof raw === 'string' ? { text: raw } : (raw ?? { text: '' });
      const ch: CellChange = { r: rowId, c: colId };
      const current = fresh ? undefined : sheet.cells.get(cellKey(rowId, colId))?.format;
      if (mode !== 'formats') {
        const read = readTypedInput(cell.text, wb.locale, toCtx, current?.nf === 'text');
        ch.i =
          read.kind === 'value' ? read.input : read.kind === 'invalid' ? { s: cell.text } : null;
        const hint = read.kind === 'value' ? read.hint : undefined;
        if (mode === 'all' && typeof raw === 'string') {
          // Text carries no format: the cell keeps its own, as when the text is typed into it.
          if (hint && (!current?.nf || current.nf === 'auto')) ch.f = hintFormat(undefined, hint);
        } else if (mode === 'all') {
          // A formula's hint never overrides the copied cell's own format.
          const own = cell.format?.nf && cell.format.nf !== 'auto';
          const lands =
            hint && !(hint.ifAutomatic && own) ? hintFormat(cell.format, hint) : cell.format;
          ch.f = formatReplacing(current, lands);
        }
      } else if (typeof raw !== 'string') ch.f = formatReplacing(current, cell.format);
      cells.push(ch);
    }
  return {
    edits: [{ sheetId, write: write(sheet.layout, g.changes, cells, rows.length * width === 1) }],
    range: landed(sel.r1, sel.c1, height, size.cols, g),
    truncated: g.truncated,
  };
}

function hintFormat(
  format: CellFormat | undefined,
  hint: { nf: CellFormat['nf']; cur?: string },
): CellFormat {
  return { ...(format ?? {}), nf: hint.nf, ...(hint.cur ? { cur: hint.cur } : {}) };
}
