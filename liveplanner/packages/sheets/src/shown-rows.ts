// The rows a filter leaves out, passed over by what acts on a selection (docs/specs/029-sheets/sheet.md "Filter"): a
// range drawn across them on screen covers only the rows it shows, so clearing, formatting, filling, pasting and
// deleting never change a cell nobody can see.
import type { GridRange } from './address';
import type { SheetLayout } from './sheet';

// Ids of the rows a filter leaves out (filteredOutRows). Rows hidden by hand are not among them.
export type LeftOut = ReadonlySet<string>;
export const NONE_LEFT_OUT: LeftOut = new Set();

// The positions r1..r2 shows, in order.
export function shownRows(layout: SheetLayout, r1: number, r2: number, out: LeftOut): number[] {
  const rows: number[] = [];
  for (let r = r1; r <= r2; r++) if (!out.has(layout.rows[r] ?? '')) rows.push(r);
  return rows;
}

// The first `count` shown positions from `r1` on, running past the grid's end when it has too few.
export function shownRowsFrom(
  layout: SheetLayout,
  r1: number,
  count: number,
  out: LeftOut,
): number[] {
  const rows: number[] = [];
  for (let r = r1; rows.length < count; r++) if (!out.has(layout.rows[r] ?? '')) rows.push(r);
  return rows;
}

// Each range as the runs of rows it shows.
export function shownRanges(
  layout: SheetLayout,
  ranges: readonly GridRange[],
  out: LeftOut,
): readonly GridRange[] {
  if (out.size === 0) return ranges;
  const parts: GridRange[] = [];
  for (const g of ranges) {
    let run: GridRange | null = null;
    for (const r of shownRows(layout, g.r1, Math.min(g.r2, layout.rows.length - 1), out)) {
      if (run && run.r2 === r - 1) run.r2 = r;
      else parts.push((run = { ...g, r1: r, r2: r }));
    }
  }
  return parts;
}
