// A Sheet as a table a public website may show (docs/specs/015-api/api.md "Sheet rows for a site"): its first row with
// anything in it names the columns, and each row under it is an item. A row or column someone hid, and a row the
// filter hides, are no part of it; nor is a column that is mostly email addresses, or any cell that is one. Values are
// the ones the Sheet shows, worked out, never a formula's text. Pure.
import type { SiteSheetColumn, SiteSheetKind, SiteSheetRow } from '@liveplanner/api-schema';
import {
  cellKey,
  columnLetters,
  displayValue,
  filteredOutRows,
  isArray,
  isError,
  isoFromSerial,
  layoutIndex,
  type Sheet,
  type Workbook,
} from '@liveplanner/sheets';

/** The most columns a table offers, and the filled cells of one its kind is read from. */
export const SITE_COLUMNS_MAX = 60;
const KIND_SAMPLE = 200;
/** The longest text a cell sends: a site's body is cut at 400. */
const TEXT_MAX = 1_000;
const LABEL_MAX = 80;
const URL_MAX = 2_048;

const PICTURE_FILE = /\.(png|jpe?g|webp|gif|avif)$/i;
const PICTURE_NAME = /photo|picture|image/i;

/** Whether a cell's whole text is an email address, bare or behind `mailto:`. Read by position, not a pattern. */
export function isEmailText(text: string): boolean {
  let t = text.trim();
  if (t.toLowerCase().startsWith('mailto:')) t = t.slice(7);
  const at = t.indexOf('@');
  if (at < 1 || at !== t.lastIndexOf('@') || t.length > 320) return false;
  const dot = t.lastIndexOf('.');
  return dot > at + 1 && dot < t.length - 1 && !/\s/.test(t);
}

/** A web address as it may be opened, or null. */
function webAddress(text: string): URL | null {
  const t = text.trim();
  if (t.length > URL_MAX || !/^https?:\/\//i.test(t) || /\s/.test(t)) return null;
  try {
    return new URL(t);
  } catch {
    return null;
  }
}

type Shown = number | string | boolean;
type Cell = { v: Shown; text: string; date: boolean; money: boolean; link: string | null };
type Column = SiteSheetColumn & { at: number };

export type SiteTable = {
  columns: Column[];
  /** The rows under the heading with anything in them, by position. */
  rows: number[];
  rowId: (r: number) => string;
  cell: (r: number, c: number) => Cell | null;
};

export function siteTable(wb: Workbook, sheet: Sheet, locale: string): SiteTable {
  const { layout } = sheet;
  const ix = layoutIndex(layout);
  const rowId = (r: number) => layout.rows[r]!;
  const cell = (r: number, c: number): Cell | null => {
    const raw = wb.value(sheet.id, r, c);
    if (raw === null || raw === '' || isArray(raw) || isError(raw)) return null;
    const format = sheet.cells.get(cellKey(layout.rows[r]!, layout.cols[c]!))?.format;
    const shown = displayValue(raw, format, locale).text.trim();
    if (!shown) return null;
    const nf = format?.nf;
    return {
      v: raw,
      text: shown.slice(0, TEXT_MAX),
      date: typeof raw === 'number' && (nf === 'date' || nf === 'datetime'),
      money: typeof raw === 'number' && (nf === 'currency' || nf === 'accounting'),
      link: wb.hyperlinkOf(sheet.id, r, c),
    };
  };

  // Where anything is, from the cells themselves: a sheet may be thousands of rows by hundreds of columns and hold a
  // few cells, so the grid is never walked.
  const byRow = new Map<number, number[]>();
  const colsFilled = new Set<number>();
  const note = (r: number | undefined, c: number | undefined) => {
    if (r === undefined || c === undefined) return;
    colsFilled.add(c);
    const held = byRow.get(r);
    if (held) held.push(c);
    else byRow.set(r, [c]);
  };
  for (const [key, held] of sheet.cells) {
    if (!held.input) continue;
    const cut = key.indexOf(':');
    note(ix.rowPos.get(key.slice(0, cut)), ix.colPos.get(key.slice(cut + 1)));
  }
  for (const { r, c } of wb.spilledCells(sheet.id)) note(r, c);

  const filtered = layout.filter ? filteredOutRows(wb, sheet.id) : null;
  const shownCol = (c: number) => !ix.hiddenCols.has(layout.cols[c]!);
  const filled = [...byRow.keys()]
    .sort((a, b) => a - b)
    .filter((r) => {
      const id = layout.rows[r]!;
      if (ix.hiddenRows.has(id) || filtered?.has(id)) return false;
      return byRow.get(r)!.some((c) => shownCol(c) && cell(r, c) !== null);
    });
  const head = filled[0];
  if (head === undefined) return { columns: [], rows: [], rowId, cell };
  const rows = filled.slice(1);

  const columns: Column[] = [];
  for (const c of [...colsFilled].sort((a, b) => a - b)) {
    if (columns.length >= SITE_COLUMNS_MAX) break;
    if (!shownCol(c)) continue;
    const label = (cell(head, c)?.text ?? '').replace(/\s+/g, ' ').slice(0, LABEL_MAX);
    const kind = kindOf(rows, (r) => cell(r, c), label);
    // Emails, or a column hidden rows alone fill.
    if (kind === 'emails' || (kind === null && !label)) continue;
    columns.push({
      id: layout.cols[c]!,
      label: isEmailText(label) || !label ? `Column ${columnLetters(c)}` : label,
      kind: kind ?? 'text',
      at: c,
    });
  }
  return { columns, rows, rowId, cell };
}

/** What most of a column's filled cells are; null for none filled. */
function kindOf(
  rows: readonly number[],
  cell: (r: number) => Cell | null,
  label: string,
): SiteSheetKind | 'emails' | null {
  let n = 0;
  const count = { number: 0, money: 0, date: 0, checkbox: 0, link: 0, image: 0, email: 0 };
  for (const r of rows) {
    if (n >= KIND_SAMPLE) break;
    const x = cell(r);
    if (!x) continue;
    n++;
    if (typeof x.v === 'boolean') count.checkbox++;
    else if (x.date) count.date++;
    else if (x.money) count.money++;
    else if (typeof x.v === 'number') count.number++;
    else if (isEmailText(x.text) || (x.link && isEmailText(x.link))) count.email++;
    else {
      const url = webAddress(x.link ?? x.text);
      if (url) count[PICTURE_FILE.test(url.pathname) ? 'image' : 'link']++;
    }
  }
  if (n === 0) return null;
  if (count.email * 2 >= n) return 'emails';
  const most = (k: number) => k * 2 > n;
  if (most(count.checkbox)) return 'checkbox';
  if (most(count.date)) return 'date';
  if (most(count.number + count.money)) return count.money >= count.number ? 'currency' : 'number';
  if (most(count.link + count.image))
    return count.image >= count.link || PICTURE_NAME.test(label) ? 'image' : 'link';
  return 'text';
}

/** One cell as its column's kind is sent, or null for none. */
function valueOf(x: Cell | null, kind: SiteSheetKind): string | null {
  if (!x || isEmailText(x.text)) return null;
  switch (kind) {
    case 'checkbox':
      return x.v === true ? 'true' : null;
    case 'date':
      return x.date ? (isoFromSerial(x.v as number)?.slice(0, 10) ?? null) : null;
    case 'link':
      return webAddress(x.link ?? x.text)?.href ?? null;
    case 'image': {
      const url = webAddress(x.link ?? x.text);
      return url?.protocol === 'https:' ? url.href : null;
    }
    default:
      return x.text;
  }
}

export type SiteRowsAsk = {
  cols: readonly string[];
  limit: number;
  offset?: number;
  group?: string;
  where?: string;
  is?: string;
  sort?: string;
  reverse?: boolean;
};

const plain = (text: string) => text.trim().toLowerCase();
const words = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

function compare(a: Shown, b: Shown): number {
  const na = typeof a === 'number';
  const nb = typeof b === 'number';
  if (na && nb) return a - b;
  if (na !== nb) return na ? -1 : 1;
  return words.compare(String(a), String(b));
}

/** The rows asked for, holding only the columns asked for; `column_gone` when the filter's column is. */
export function siteRows(
  { columns, rows, rowId, cell }: SiteTable,
  ask: SiteRowsAsk,
):
  | { columns: SiteSheetColumn[]; rows: SiteSheetRow[]; groups?: string[]; total: number }
  | 'column_gone' {
  const byId = new Map(columns.map((c) => [c.id, c]));
  const cols = ask.cols.map((id) => byId.get(id)).filter((c): c is Column => !!c);
  const where = ask.where === undefined ? null : byId.get(ask.where);
  if (where === undefined) return 'column_gone';
  const is = plain(ask.is ?? '');
  const items: { r: number; values: Record<string, string> }[] = [];
  for (const r of rows) {
    if (where && plain(cell(r, where.at)?.text ?? '') !== is) continue;
    const values: Record<string, string> = {};
    for (const c of cols) {
      const v = valueOf(cell(r, c.at), c.kind);
      if (v !== null) values[c.id] = v;
    }
    // Nothing the site shows: no item.
    if (Object.keys(values).length) items.push({ r, values });
  }
  const group = ask.group === undefined ? undefined : byId.get(ask.group);
  const groupOf = (r: number) => {
    const x = group ? cell(r, group.at) : null;
    return x && !isEmailText(x.text) ? x.text.slice(0, LABEL_MAX) : '';
  };
  // In the order the sheet has them, before any sort.
  const groups = group ? [...new Set(items.map((i) => groupOf(i.r)).filter(Boolean))] : undefined;
  const sort = ask.sort === undefined ? undefined : byId.get(ask.sort);
  if (sort) {
    const at = new Map(items.map((i) => [i.r, cell(i.r, sort.at)?.v ?? null]));
    items.sort((a, b) => {
      const x = at.get(a.r)!;
      const y = at.get(b.r)!;
      if (x === null || y === null) return x === y ? a.r - b.r : x === null ? 1 : -1;
      return (ask.reverse ? compare(y, x) : compare(x, y)) || a.r - b.r;
    });
  }
  const from = ask.offset ?? 0;
  return {
    columns: cols.map(({ id, label, kind }) => ({ id, label, kind })),
    rows: items.slice(from, from + ask.limit).map(({ r, values }) => ({
      id: rowId(r),
      ...(groupOf(r) ? { group: groupOf(r) } : {}),
      values,
    })),
    ...(groups ? { groups } : {}),
    total: items.length,
  };
}
