// A read range's cells as CSV (`sheet get --csv`, docs/specs/015-api/cli.md "Sheets"): every row and column of the
// range, the values as the sheet shows them, empty cells empty. Written as a download is (toCsv `safe`): a field a
// spreadsheet would run as a formula is made inert.
import { parseA1, parseRangeText, toCsv } from '@liveplanner/sheets';

type ReadCell = { at: string; display: string };

export function cellsCsv(range: string, cells: readonly ReadCell[]): string {
  const grid = parseRangeText(range);
  if (!grid) return '';
  const rows = Array.from({ length: grid.r2 - grid.r1 + 1 }, () =>
    Array.from({ length: grid.c2 - grid.c1 + 1 }, () => ''),
  );
  for (const cell of cells) {
    const at = parseA1(cell.at);
    if (at && at.r >= grid.r1 && at.r <= grid.r2 && at.c >= grid.c1 && at.c <= grid.c2)
      rows[at.r - grid.r1]![at.c - grid.c1] = cell.display;
  }
  return toCsv(rows, { safe: true });
}
