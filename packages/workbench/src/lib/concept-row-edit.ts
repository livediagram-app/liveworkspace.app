// A concept graphic's row, asked to open for typing as soon as it is drawn: a product that adds a row from the canvas
// asks here, and the graphic's face takes the request once that row is on screen. Held for a moment only, so one that
// is never drawn (the add was refused) cannot open a row later.

type Request = { elementId: string; row: number; at: number };

const LAPSE_MS = 2000;

let pending: Request | null = null;

/** Ask for `row` (from 0) of the graphic `elementId` to open with its words selected. */
export function requestConceptRowEdit(elementId: string, row: number): void {
  pending = { elementId, row, at: Date.now() };
}

/** The row `elementId` is asked to open, if it has it by now; taking it clears it. */
export function takeConceptRowEdit(elementId: string, rows: number): number | null {
  if (!pending || pending.elementId !== elementId) return null;
  if (Date.now() - pending.at > LAPSE_MS) {
    pending = null;
    return null;
  }
  if (pending.row >= rows) return null;
  const { row } = pending;
  pending = null;
  return row;
}
