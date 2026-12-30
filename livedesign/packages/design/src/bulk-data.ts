// Bulk Create's data (docs/specs/007-editor/bulk-create.md "1. Data"): the columns and rows a run makes pages from,
// read from a CSV or a Sheet's rows, every value text. Pure: no reading, only shaping what was read.
import { parseCsv } from '@liveworkspace/model-core/csv';
import { cutText } from '@liveworkspace/model-core/text-cut';

/** The most rows one run makes pages from (the card's decision). */
export const BULK_ROWS_MAX = 500;
/** The most columns read: plan records' fields cap, A to Z. */
export const BULK_COLUMNS_MAX = 26;
/** The most characters of one value kept. */
export const BULK_VALUE_MAX = 1000;
/** The largest CSV file read. */
export const BULK_CSV_MAX_BYTES = 1024 * 1024;
/** The rows Preview steps through. */
export const BULK_PREVIEW_ROWS = 3;

export type BulkSource = 'sheet' | 'csv';

export type BulkData = {
  // What the data is called in the summary: "Badges · Sheet 1", "Pasted CSV", a file's name.
  name: string;
  source: BulkSource;
  columns: string[];
  // One array of `columns.length` values each, in order.
  rows: string[][];
};

export type BulkDataRefusal = 'empty' | 'no_rows' | 'too_many';

/** A column's letter, as a spreadsheet heads it: 0 is A, 25 is Z, 26 is AA. */
export function columnLetter(index: number): string {
  let n = index;
  let out = '';
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

/** The columns from a header row: trimmed, a blank one named "Column B" (its letter), a repeat numbered ("Name 2"). */
export function bulkColumns(header: readonly string[]): string[] {
  const taken = new Set<string>();
  return header.slice(0, BULK_COLUMNS_MAX).map((cell, i) => {
    const base = cutText(cell.trim(), 200) || `Column ${columnLetter(i)}`;
    let name = base;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} ${n}`;
    taken.add(name.toLowerCase());
    return name;
  });
}

/**
 * Data from a header and its rows: the columns as bulkColumns names them, each row cut or padded to them, each value
 * trimmed of line ends at its edges and cut to BULK_VALUE_MAX, and a row with nothing in it left out. Every row is
 * kept, so a refusal can count them.
 */
export function bulkDataFromTable(
  name: string,
  source: BulkSource,
  header: readonly string[],
  body: readonly (readonly unknown[])[],
): BulkData {
  const columns = header.length > 0 ? bulkColumns(header) : [];
  const rows: string[][] = [];
  for (const raw of body) {
    const row = columns.map((_, i) => valueText(raw[i]));
    if (row.some((v) => v.trim() !== '')) rows.push(row);
  }
  return { name, source, columns, rows };
}

function valueText(v: unknown): string {
  if (v === null || v === undefined) return '';
  const text =
    typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : '';
  return cutText(text.trim(), BULK_VALUE_MAX);
}

/** Data from CSV text: its first record the header (parseCsv, left to right). */
export function bulkDataFromCsv(name: string, text: string): BulkData {
  const [header, ...records] = parseCsv(text);
  return bulkDataFromTable(
    name,
    'csv',
    header?.cells ?? [],
    records.map((r) => r.cells),
  );
}

/** Why the data cannot make pages, or null when it can. */
export function bulkDataRefusal(data: BulkData): BulkDataRefusal | null {
  if (data.columns.length === 0) return 'empty';
  if (data.rows.length === 0) return 'no_rows';
  if (data.rows.length > BULK_ROWS_MAX) return 'too_many';
  return null;
}

/**
 * The rows under a header in a Sheet's filled extent (`A1:D61` → 60), read left to right; null for anything else.
 * A Sheet past BULK_ROWS_MAX is refused before its rows are read.
 */
export function extentRows(a1: string | null | undefined): number | null {
  if (!a1) return null;
  const colon = a1.indexOf(':');
  const end = colon >= 0 ? a1.slice(colon + 1) : a1;
  let i = 0;
  while (i < end.length && /[A-Za-z$]/.test(end[i]!)) i++;
  if (i === 0) return null;
  const digits = end.slice(i).replace('$', '');
  if (digits === '' || !/^\d+$/.test(digits)) return null;
  return Math.max(0, Number(digits) - 1);
}

/** The plain sentence for a refusal (spec "Refused, in plain words"). */
export function bulkRefusalMessage(why: BulkDataRefusal, rows = 0): string {
  if (why === 'too_many')
    return `This list has ${rows.toLocaleString('en-US')} rows. Bulk Create makes at most ${BULK_ROWS_MAX} pages at a time: use ${BULK_ROWS_MAX} rows or fewer.`;
  if (why === 'no_rows') return 'There are no rows under the column names.';
  return 'Paste or upload a CSV with a row of column names first.';
}
