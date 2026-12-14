// Sheets that name no sheet (docs/specs/029-sheets/sheet-store.md "A Sheet element always names its sheet"; blueprint
// edit-operations.md "Sheets that name no sheet"): the half of the check that needs the plan's sheets, which the api
// reads. planSheetIssue (./plan-elements) already refused a Sheet with no sheetId at all.

import { PLAN_SHEET_HOW } from './plan-elements';

// A Sheet element and the sheet it names.
export type SheetFrame = { id: string; sheetId: string };

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

// A Sheet's frame, or null for any other element and for a Sheet still being made (a template start or a copy not yet
// made: what makes the tab makes its sheet).
function frameOf(el: unknown): SheetFrame | null {
  if (!isRec(el) || el.type !== 'shape' || el.shape !== 'plan-sheet') return null;
  const ref = el.planSheet;
  if (!isRec(ref) || typeof ref.sheetId !== 'string' || ref.sheetId === '') return null;
  if (ref.start !== undefined || ref.copyOf !== undefined) return null;
  return { id: typeof el.id === 'string' ? el.id : '', sheetId: ref.sheetId };
}

// The Sheets of `next` that `previous` does not hold as they are (same id, same sheet): only those are checked, so a
// Sheet stored before the check, orphan or not, never blocks another change to its tab.
export function newSheetFrames(
  next: readonly unknown[],
  previous: readonly unknown[],
): SheetFrame[] {
  const held = new Set<string>();
  for (const el of previous) {
    const frame = frameOf(el);
    if (frame) held.add(`${frame.id}\u0000${frame.sheetId}`);
  }
  const out: SheetFrame[] = [];
  for (const el of next) {
    const frame = frameOf(el);
    if (frame && !held.has(`${frame.id}\u0000${frame.sheetId}`)) out.push(frame);
  }
  return out;
}

// Why the first frame names a sheet the plan does not hold, as a sentence; null when every one names one it holds.
export function unboundSheetIssue(
  frames: readonly SheetFrame[],
  sheetIds: ReadonlySet<string>,
): string | null {
  const orphan = frames.find((f) => !sheetIds.has(f.sheetId));
  if (!orphan) return null;
  const where = orphan.id ? `element "${orphan.id}"` : 'a plan-sheet';
  return `${where}: planSheet names sheet "${orphan.sheetId}", which this plan does not hold; ${PLAN_SHEET_HOW}`;
}
