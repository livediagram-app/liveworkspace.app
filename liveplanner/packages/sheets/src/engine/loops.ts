// Circular references (docs/specs/029-sheets/formulas.md "Errors"): the error every formula of a loop shows, with its
// path for the hover.
import { formatA1 } from '../address';
import { quoteSheet } from '../formula/stored';
import { err, type SheetError } from '../formula/values';
import { layoutIndex } from '../layout';
import type { Sheet } from '../sheet';

// A loop through other sheets names each cell's sheet ('Q3 Costs'!A1 → 'Sheet 1'!A1), else "A1 → A1" reads as a
// cell reading itself; a loop on one sheet keeps the short form (B2 → C2 → B2). Cells by id (`sheetId|rowId:colId`).
export function circular(
  sheets: ReadonlyMap<string, Sheet>,
  path: readonly string[],
  back: string,
): SheetError {
  const ids = [...path, back];
  const sheetOf = (id: string) => id.slice(0, id.indexOf('|'));
  const crossSheet = ids.some((id) => sheetOf(id) !== sheetOf(ids[0]!));
  const names = ids.map((id) => {
    const bar = id.indexOf('|');
    const sheet = sheets.get(id.slice(0, bar));
    const key = id.slice(bar + 1);
    const colon = key.indexOf(':');
    if (!sheet) return '?';
    const ix = layoutIndex(sheet.layout);
    const r = ix.rowPos.get(key.slice(0, colon));
    const c = ix.colPos.get(key.slice(colon + 1));
    if (r === undefined || c === undefined) return '?';
    return crossSheet ? `${quoteSheet(sheet.title)}!${formatA1(r, c)}` : formatA1(r, c);
  });
  return err('#REF!', `Circular reference: ${names.join(' → ')}`);
}
