// Insert Cells and Delete Cells (docs/specs/029-sheets/sheet.md "Insert Cells and Delete Cells"): the cells below (or
// to the right of) a range move down (right) to make room for empty ones, or up (left) to close the gap a deleted
// range leaves. Built on the cut-paste move, so every formula that read a moved cell reads it at its new place; a
// range the change falls inside grows or shrinks, as it does when a whole row is inserted or deleted.
import { pasteCut, type PasteResult, type RefMove } from './commands-paste';
import { layoutIndex } from './layout';
import type { Rand } from './ids';
import { NONE_LEFT_OUT, type LeftOut } from './shown-rows';
import { formatRange, type GridRange } from './address';
import { cellKey, type SheetLayout, type StoredRef } from './sheet';
import type { CellChange } from './store';
import type { Workbook } from './engine/workbook';

export type ShiftMode = 'insertDown' | 'insertRight' | 'deleteUp' | 'deleteLeft';

// How a reference reads after the shift: only one whose columns (rows, for a shift across) all lie in the moving
// band, since only those cells move.
function shiftRef(
  layout: SheetLayout,
  range: GridRange,
  down: boolean,
  deleting: boolean,
): RefMove {
  const ix = layoutIndex(layout);
  const [along, across] = down ? [ix.rowPos, ix.colPos] : [ix.colPos, ix.rowPos];
  const [a1, a2, x1, x2] = down
    ? (['r1', 'r2', 'c1', 'c2'] as const)
    : (['c1', 'c2', 'r1', 'r2'] as const);
  const [at, end] = down ? [range.r1, range.r2] : [range.c1, range.c2];
  const [side1, side2] = down ? [range.c1, range.c2] : [range.r1, range.r2];
  const size = end - at + 1;
  const inBand = (id: string | undefined) => {
    const p = id === undefined ? undefined : across.get(id);
    return p !== undefined && p >= side1 && p <= side2;
  };
  return (ref, grid) => {
    const single = ref.r2 === undefined && ref.c2 === undefined;
    // A whole row or column, or an open end across the band, is not only the cells that move.
    if (ref[a1] === undefined || !inBand(ref[x1]) || !(single || inBand(ref[x2]))) return ref;
    const p = along.get(ref[a1]!);
    const q = ref[a2] === undefined ? undefined : along.get(ref[a2]!);
    if (p === undefined || (ref[a2] !== undefined && q === undefined)) return ref;
    const ids = down ? grid.rowIds : grid.colIds;
    // A typed range may run upwards (A5:A1): its first line is the lesser either way.
    const flipped = q !== undefined && q < p;
    let lo = flipped ? q : p;
    let hi = q === undefined ? undefined : flipped ? p : q;
    if (deleting) {
      if (single && lo >= at && lo <= end) return null;
      lo = lo > end ? lo - size : Math.min(lo, at);
      if (hi !== undefined) hi = hi > end ? hi - size : Math.min(hi, at - 1);
      if (hi !== undefined && hi < lo) return null;
    } else {
      const last = ids.length - 1;
      if (lo >= at) lo = Math.min(lo + size, last);
      if (hi !== undefined && hi >= at) hi = Math.min(hi + size, last);
    }
    const first = ids[flipped ? hi! : lo]!;
    const second = hi === undefined ? undefined : ids[flipped ? lo : hi]!;
    if (first === ref[a1] && second === ref[a2]) return ref;
    const out: StoredRef = { ...ref, [a1]: first };
    if (second !== undefined) out[a2] = second;
    return out;
  };
}

// The writes that shift, null when there is nothing to do (an empty sheet beyond the range, nothing to delete), or
// 'full' when filled cells would be pushed past the largest grid a sheet may have: they would be lost, so nothing moves,
// or 'leftOut' when the change reaches rows a filter leaves out (`out`).
export function shiftCells(
  wb: Workbook,
  sheetId: string,
  range: GridRange,
  mode: ShiftMode,
  rand: Rand = Math.random,
  out: LeftOut = NONE_LEFT_OUT,
): PasteResult | 'full' | 'leftOut' | null {
  const sheet = wb.sheet(sheetId);
  if (!sheet) return null;
  const { rows, cols } = sheet.layout;
  const down = mode === 'insertDown' || mode === 'deleteUp';
  const deleting = mode === 'deleteUp' || mode === 'deleteLeft';
  const size = down ? range.r2 - range.r1 + 1 : range.c2 - range.c1 + 1;
  // The last line holding a cell of the moving band.
  const kept = (r: number, c: number) => {
    const rowId = rows[r];
    const colId = cols[c];
    return !!rowId && !!colId && sheet.cells.has(cellKey(rowId, colId));
  };
  const keptLine = (at: number) => {
    const [a, b] = down ? [range.c1, range.c2] : [range.r1, range.r2];
    for (let i = a; i <= b; i++) if (down ? kept(at, i) : kept(i, at)) return true;
    return false;
  };
  const start = down ? range.r1 : range.c1;
  const ext = wb.extent(sheetId);
  let last = (down ? ext.rows : ext.cols) - 1;
  while (last >= start && !keptLine(last)) last--;
  if (last < start) return null;
  // Cells in a row a filter leaves out would move, or be deleted, unseen.
  if (out.size)
    for (let r = range.r1; r <= (down ? last : range.r2); r++)
      if (out.has(rows[r] ?? '')) return 'leftOut';
  // The block that moves: from the range's start (insert) or just past its end (delete) to that last line.
  const from = deleting ? start + size : start;
  const depth = Math.max(0, last - from + 1);
  // Deleting clears the range itself first (what moves in then lands over it).
  const cleared: CellChange[] = [];
  if (deleting)
    for (let r = range.r1; r <= range.r2; r++)
      for (let c = range.c1; c <= range.c2; c++)
        if (kept(r, c)) cleared.push({ r: rows[r]!, c: cols[c]!, i: null, f: null });
  const block: GridRange = down
    ? { ...range, r1: from, r2: from + depth - 1 }
    : { ...range, c1: from, c2: from + depth - 1 };
  const to = deleting ? start : start + size;
  const moved = pasteCut(
    wb,
    sheetId,
    down ? { r: to, c: range.c1 } : { r: range.r1, c: to },
    {
      from: { sheetId, r: block.r1, c: block.c1, range: formatRange(range) },
      rows: down ? depth : range.r2 - range.r1 + 1,
      cols: down ? range.c2 - range.c1 + 1 : depth,
    },
    rand,
    {
      gone: new Set(cleared.map((x) => cellKey(x.r, x.c))),
      refMove: shiftRef(sheet.layout, range, down, deleting),
    },
  );
  if (!moved) return null;
  if (moved.truncated) return 'full';
  // The clearing goes first in this sheet's write, so a moved cell landing in the range wins. (Closing a gap never
  // grows the grid, so that write is always a plain cells write.)
  const edits = moved.edits.map((e) =>
    e.sheetId === sheetId && e.write.kind === 'cells'
      ? { ...e, write: { ...e.write, cells: [...cleared, ...e.write.cells] } }
      : e,
  );
  if (cleared.length && !edits.some((e) => e.sheetId === sheetId))
    edits.push({ sheetId, write: { kind: 'cells', cells: cleared } });
  return { edits, range, truncated: false };
}
