'use client';

// When rows or columns move under this person (someone else inserts, deletes, moves or sorts them), their edit and
// selection follow their cells (docs/specs/029-sheets/sheet.md "Collaboration"): positions are read through the
// old layout's ids and found again in the new one. An edit whose cell was deleted is thrown away, and said.
import { useEffect, useRef } from 'react';
import type { GridRange, Selection, SheetLayout } from '@liveplanner/sheets';
import type { Editing } from './sheet-controller';

export const EDIT_LOST = 'Someone deleted the row you were editing';
const EDIT_LOST_COLUMN = 'Someone deleted the column you were editing';

// A position in `from`, found in `to` by its id (null when the line is gone).
function follow(from: readonly string[], to: readonly string[], at: number): number | null {
  const id = from[at];
  if (id === undefined) return null;
  const i = to.indexOf(id);
  return i < 0 ? null : i;
}

// The selection's positions moved with their lines; a line gone keeps its position, within the grid.
export function followSelection(sel: Selection, from: SheetLayout, to: SheetLayout): Selection {
  const rows = to.rows.length;
  const cols = to.cols.length;
  const r = (at: number) => follow(from.rows, to.rows, at) ?? Math.min(at, rows - 1);
  const c = (at: number) => follow(from.cols, to.cols, at) ?? Math.min(at, cols - 1);
  const range = (g: GridRange): GridRange => {
    const r1 = r(g.r1);
    const r2 = r(g.r2);
    const c1 = c(g.c1);
    const c2 = c(g.c2);
    return {
      r1: Math.min(r1, r2),
      r2: Math.max(r1, r2),
      c1: Math.min(c1, c2),
      c2: Math.max(c1, c2),
    };
  };
  return {
    ranges: sel.ranges.map(range),
    active: { r: r(sel.active.r), c: c(sel.active.c) },
    anchor: { r: r(sel.anchor.r), c: c(sel.anchor.c) },
  };
}

// The selection held within a grid of `rows` by `cols` (the same object when it already is): this person's own
// change that takes lines off the end (the undo of a paste that grew the sheet) leaves positions past the grid,
// which have no geometry to draw.
export function clampSelection(sel: Selection, rows: number, cols: number): Selection {
  const r = (at: number) => Math.max(0, Math.min(at, rows - 1));
  const c = (at: number) => Math.max(0, Math.min(at, cols - 1));
  const out = (row: number, col: number) => row >= rows || col >= cols;
  if (
    !sel.ranges.some((g) => out(g.r2, g.c2)) &&
    !out(sel.active.r, sel.active.c) &&
    !out(sel.anchor.r, sel.anchor.c)
  )
    return sel;
  return {
    ranges: sel.ranges.map((g) => ({ r1: r(g.r1), r2: r(g.r2), c1: c(g.c1), c2: c(g.c2) })),
    active: { r: r(sel.active.r), c: c(sel.active.c) },
    anchor: { r: r(sel.anchor.r), c: c(sel.anchor.c) },
  };
}

// The copied range's outline moved with its lines, as the clip is (a paste reads its cells by id); null, no outline,
// once one of its ends is gone.
export function followOutline(g: GridRange, from: SheetLayout, to: SheetLayout): GridRange | null {
  const r1 = follow(from.rows, to.rows, g.r1);
  const r2 = follow(from.rows, to.rows, g.r2);
  const c1 = follow(from.cols, to.cols, g.c1);
  const c2 = follow(from.cols, to.cols, g.c2);
  if (r1 === null || r2 === null || c1 === null || c2 === null) return null;
  return r1 <= r2 && c1 <= c2 ? { r1, r2, c1, c2 } : null;
}

export function useFollowLayout({
  layout,
  editing,
  setEditing,
  selectionNow,
  setSelection,
  marquee,
  setMarquee,
  toast,
  takeOwnLayout,
}: {
  layout: SheetLayout;
  editing: Editing | null;
  setEditing: (e: Editing | null) => void;
  selectionNow: () => Selection;
  setSelection: (s: Selection) => void;
  marquee: { range: GridRange; cut: boolean } | null;
  setMarquee: (m: { range: GridRange; cut: boolean } | null) => void;
  toast: (message: string) => void;
  // Whether the change seen was this person's own (read once).
  takeOwnLayout: () => boolean;
}): void {
  const seen = useRef(layout);
  useEffect(() => {
    const from = seen.current;
    seen.current = layout;
    if (from === layout || (from.rows === layout.rows && from.cols === layout.cols)) return;
    if (marquee) {
      const range = followOutline(marquee.range, from, layout);
      setMarquee(range && { ...marquee, range });
    }
    const own = takeOwnLayout();
    if (own) {
      const now = selectionNow();
      const held = clampSelection(now, layout.rows.length, layout.cols.length);
      if (held !== now) setSelection(held);
    } else setSelection(followSelection(selectionNow(), from, layout));
    // The edit stays with its cell whoever moved it (the toolbar and the menus work while a cell is typed in).
    if (!editing) return;
    const r = follow(from.rows, layout.rows, editing.r);
    const c = follow(from.cols, layout.cols, editing.c);
    if (r === null || c === null) {
      setEditing(null);
      if (!own) toast(r === null ? EDIT_LOST : EDIT_LOST_COLUMN);
    } else if (r !== editing.r || c !== editing.c) setEditing({ ...editing, r, c });
  }, [layout]); // oxlint-disable-line react/exhaustive-deps -- follows a layout change only; the selection, outline and edit are read as they stand
}
