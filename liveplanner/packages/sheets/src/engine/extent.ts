// How far a sheet is filled, as positions + 1 (0 for nothing).
import { layoutIndex } from '../layout';
import type { Sheet } from '../sheet';

export type Extent = { rows: number; cols: number };

export function furthest(a: Extent, b: Extent | undefined): Extent {
  return b ? { rows: Math.max(a.rows, b.rows), cols: Math.max(a.cols, b.cols) } : a;
}

// To the last cell with an input.
export function inputExtent(sheet: Sheet): Extent {
  const e = { rows: 0, cols: 0 };
  const ix = layoutIndex(sheet.layout);
  for (const [key, cell] of sheet.cells) {
    if (!cell.input) continue;
    const i = key.indexOf(':');
    const r = ix.rowPos.get(key.slice(0, i));
    const c = ix.colPos.get(key.slice(i + 1));
    if (r === undefined || c === undefined) continue;
    if (r + 1 > e.rows) e.rows = r + 1;
    if (c + 1 > e.cols) e.cols = c + 1;
  }
  return e;
}

// A reader that is no cell: how far a sheet is filled, asked from outside the workbook.
export const FILLED = '~filled';

// How far each sheet's spills reach, as the open references (`A:A`, `A2:A`) read it, and the formulas that read it. A
// sheet is settled once all its spills are worked out; one read before that is pending, and if its spills then end
// elsewhere those formulas are worked out again.
export class SpillExtents {
  private readonly reach = new Map<string, Extent>();
  private readonly readers = new Map<string, Set<string>>();
  private readonly settled = new Set<string>();
  readonly pending = new Set<string>();

  read(sheetId: string, reader: string): Extent | undefined {
    let readers = this.readers.get(sheetId);
    if (!readers) this.readers.set(sheetId, (readers = new Set()));
    readers.add(reader);
    if (!this.settled.has(sheetId)) this.pending.add(sheetId);
    return this.reach.get(sheetId);
  }

  // A spill of the sheet came or went: how far they reach is worked out again, when something reads it.
  unsettle(sheetId: string): void {
    this.settled.delete(sheetId);
    if (this.readers.get(sheetId)?.size) this.pending.add(sheetId);
  }

  // The sheet's spills are all worked out: who read them reaching elsewhere, or null when they end where they did.
  settle(
    sheetId: string,
    claims: Iterable<{ sheetId: string; r2: number; c2: number }>,
  ): string[] | null {
    this.pending.delete(sheetId);
    this.settled.add(sheetId);
    const now = { rows: 0, cols: 0 };
    for (const claim of claims) {
      if (claim.sheetId !== sheetId) continue;
      now.rows = Math.max(now.rows, claim.r2 + 1);
      now.cols = Math.max(now.cols, claim.c2 + 1);
    }
    const was = this.reach.get(sheetId);
    if ((was?.rows ?? 0) === now.rows && (was?.cols ?? 0) === now.cols) return null;
    this.reach.set(sheetId, now);
    return [...(this.readers.get(sheetId) ?? [])];
  }

  forget(reader: string): void {
    for (const readers of this.readers.values()) readers.delete(reader);
  }

  clear(): void {
    this.reach.clear();
    this.readers.clear();
    this.settled.clear();
    this.pending.clear();
  }
}
