// The filter (docs/specs/029-sheets/sheet.md "Filter"): which rows of the filtered range every column's condition
// keeps. A column filters by the displayed values kept and/or a condition.
import { readDateText } from './shown-dates';
import { isoFromSerial } from './dates';
import { localeSeparators, parsePlainNumber, readNumberText } from './input';
import { displayValue } from './number-format';
import { layoutIndex, posRangeOf } from './layout';
import { cellKey, type CellFormat, type FilterCondition } from './sheet';
import { isError, numberText, type Scalar, type Value } from './formula/values';
import { INPUT_MAX, SHEET_ROWS_MAX } from './limits';
import type { Workbook } from './engine/workbook';

export const CONDITION_OPS: readonly NonNullable<FilterCondition['op']>[] = [
  'empty',
  'notEmpty',
  'contains',
  'notContains',
  'startsWith',
  'endsWith',
  'exactly',
  'dateBefore',
  'dateAfter',
  'dateOn',
  'gt',
  'gte',
  'lt',
  'lte',
  'between',
  'eq',
  'neq',
];

const CONDITION_KEYS = new Set(['values', 'valuesIn', 'op', 'a', 'b']);
const LOCALE_SHAPE = /^[A-Za-z0-9-]{2,35}$/;
const shortText = (v: unknown) => typeof v === 'string' && v.length <= INPUT_MAX;

/** Whether `v` is a filter condition as a write may store one: its listed values (strings, at most
 *  a sheet's rows), a known operator and its operands (short strings), nothing else. Every viewer
 *  draws a stored condition, so a malformed one would break the sheet for all of them. */
export function isFilterCondition(v: unknown): v is FilterCondition {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const c = v as Record<string, unknown>;
  if (!Object.keys(c).every((k) => CONDITION_KEYS.has(k))) return false;
  if (
    c.values !== undefined &&
    !(Array.isArray(c.values) && c.values.length <= SHEET_ROWS_MAX && c.values.every(shortText))
  )
    return false;
  if (
    c.valuesIn !== undefined &&
    !(typeof c.valuesIn === 'string' && LOCALE_SHAPE.test(c.valuesIn))
  )
    return false;
  if (c.op !== undefined && !(CONDITION_OPS as readonly unknown[]).includes(c.op)) return false;
  return (c.a === undefined || shortText(c.a)) && (c.b === undefined || shortText(c.b));
}

function asNumber(text: string | undefined, locale: string): number | null {
  if (text === undefined) return null;
  const n = parsePlainNumber(text) ?? readNumberText(text, locale);
  if (n !== null) return n;
  const d = readDateText(text, locale);
  return d ? d.serial : null;
}

const NUMBER_OPS: ReadonlySet<string> = new Set([
  ...['dateBefore', 'dateAfter', 'dateOn', 'gt', 'gte', 'lt', 'lte', 'between', 'eq', 'neq'],
]);

// A condition's value as typed in `locale`, as it is stored: a number with a plain `.` and a date as YYYY-MM-DD, so
// `1,5` or `08/10/2026` means to every viewer, and to an export, what it meant to the person who typed it.
export function conditionValueOf(typed: string, op: FilterCondition['op'], locale: string): string {
  if (!op || !NUMBER_OPS.has(op)) return typed;
  const n = readNumberText(typed, locale);
  if (n !== null) return numberText(n);
  const d = readDateText(typed, locale);
  if (!d) return typed;
  const day = isoFromSerial(d.serial);
  if (!day) return typed;
  if (!d.hasTime) return day;
  const t = displayValue(d.serial, { nf: 'custom', nc: 'hh:mm:ss' }, 'en-GB').text;
  return `${day} ${t}`;
}

// A stored condition value as its form and its line show it: a number and a date as `locale` writes them.
export function conditionValueText(
  stored: string,
  op: FilterCondition['op'],
  locale: string,
): string {
  if (!op || !NUMBER_OPS.has(op)) return stored;
  if (parsePlainNumber(stored) !== null)
    return stored.trim().replace('.', localeSeparators(locale).decimal);
  if (!/^\d{4}-\d{2}-\d{2}( |$)/.test(stored)) return stored;
  const d = readDateText(stored, locale);
  const text = d && displayValue(d.serial, { nf: d.hasTime ? 'datetime' : 'date' }, locale).text;
  return text && conditionValueOf(text, op, locale) === stored ? text : stored;
}

export function conditionMatches(
  cond: FilterCondition,
  value: Scalar,
  shown: string,
  locale: string,
  // `cond.values` as a set, built once per filter rather than scanned per row.
  valueSet?: ReadonlySet<string>,
): boolean {
  return conditionMatcher(cond, locale, valueSet)(value, shown);
}

// A condition read once (its operands parsed, its text lowered), for checking many cells: a format rule's condition
// is checked for every drawn cell it covers (conditional-formatting.md "Performance").
export function conditionMatcher(
  cond: FilterCondition,
  locale: string,
  valueSet?: ReadonlySet<string>,
): (value: Scalar, shown: string) => boolean {
  const a = (cond.a ?? '').toLowerCase();
  const na = asNumber(cond.a, locale);
  const nb = asNumber(cond.b, locale);
  const values = cond.values;
  const kept = values ? (valueSet ?? new Set(values)) : null;
  return (value, shown) => {
    if (kept && !kept.has(shown)) return false;
    if (!cond.op) return true;
    const empty = value === null || value === '';
    const text = shown.toLowerCase();
    const num = typeof value === 'number' ? value : null;
    switch (cond.op) {
      case 'empty':
        return empty;
      case 'notEmpty':
        return !empty;
      case 'contains':
        return text.includes(a);
      case 'notContains':
        return !text.includes(a);
      case 'startsWith':
        return text.startsWith(a);
      case 'endsWith':
        return text.endsWith(a);
      case 'exactly':
        return text === a;
      case 'dateBefore':
      case 'lt':
        return (
          num !== null && na !== null && num < (cond.op === 'dateBefore' ? Math.floor(na) : na)
        );
      case 'dateAfter':
        return num !== null && na !== null && Math.floor(num) > Math.floor(na);
      case 'dateOn':
        return num !== null && na !== null && Math.floor(num) === Math.floor(na);
      case 'gt':
        return num !== null && na !== null && num > na;
      case 'gte':
        return num !== null && na !== null && num >= na;
      case 'lte':
        return num !== null && na !== null && num <= na;
      case 'between':
        return (
          num !== null &&
          na !== null &&
          nb !== null &&
          num >= Math.min(na, nb) &&
          num <= Math.max(na, nb)
        );
      case 'eq':
        return na !== null ? num === na : text === a;
      case 'neq':
        return na !== null ? num !== na : text !== a;
    }
  };
}

// Whether Filter by Values keeps a cell: by what it shows in the locale the values were chosen in, so a date column
// filtered by someone in the US keeps the same rows for everyone.
function valueKept(
  cond: FilterCondition | undefined,
  locale: string,
): (v: Value, format: CellFormat | undefined) => boolean {
  if (!cond?.values || !isFilterCondition(cond)) return () => true;
  const set = new Set(cond.values);
  const as = cond.valuesIn ?? locale;
  return (v, format) => set.has(displayValue(v, format, as).text);
}

// The row ids the sheet's filter hides (its header row never).
export function filteredOutRows(wb: Workbook, sheetId: string): Set<string> {
  const out = new Set<string>();
  const sheet = wb.sheet(sheetId);
  const filter = sheet?.layout.filter;
  if (!sheet || !filter) return out;
  const box = posRangeOf(sheet.layout, filter);
  if (!box) return out;
  const ix = layoutIndex(sheet.layout);
  // A condition stored before writes were checked may be malformed (isFilterCondition): it filters
  // nothing, rather than breaking the sheet for every viewer. Checked once here, not per row.
  const conds = Object.entries(filter.conds)
    .map(([col, cond]) => ({ c: ix.colPos.get(col), col, cond }))
    .filter(
      (x): x is { c: number; col: string; cond: FilterCondition } =>
        x.c !== undefined && isFilterCondition(x.cond),
    )
    .map(({ c, col, cond: { values: _values, ...rest }, cond }) => ({
      c,
      col,
      matches: conditionMatcher(rest, wb.locale),
      kept: valueKept(cond, wb.locale),
    }));
  if (conds.length === 0) return out;
  for (let r = box.r1 + 1; r <= box.r2; r++) {
    const rowId = sheet.layout.rows[r]!;
    for (const { c, col, matches, kept } of conds) {
      const v = wb.value(sheetId, r, c);
      const format = sheet.cells.get(cellKey(rowId, col))?.format;
      const shown = displayValue(v, format, wb.locale).text;
      if (!kept(v, format) || !matches(isError(v) ? v : (v as Scalar), shown)) {
        out.add(rowId);
        break;
      }
    }
  }
  return out;
}

// A column's displayed values under the filter's header, with how many rows show each and
// whether the column's filter keeps it, for Filter by Values.
export function columnValueCounts(
  wb: Workbook,
  sheetId: string,
  colId: string,
): { text: string; count: number; kept: boolean }[] {
  const sheet = wb.sheet(sheetId);
  const filter = sheet?.layout.filter;
  if (!sheet || !filter) return [];
  const box = posRangeOf(sheet.layout, filter);
  const c = layoutIndex(sheet.layout).colPos.get(colId);
  if (!box || c === undefined) return [];
  const keeps = valueKept(filter.conds[colId], wb.locale);
  const counts = new Map<string, { count: number; kept: boolean }>();
  for (let r = box.r1 + 1; r <= box.r2; r++) {
    const v = wb.value(sheetId, r, c);
    const format = sheet.cells.get(cellKey(sheet.layout.rows[r]!, colId))?.format;
    const { text } = displayValue(v, format, wb.locale);
    const seen = counts.get(text);
    counts.set(text, {
      count: (seen?.count ?? 0) + 1,
      kept: (seen?.kept ?? false) || keeps(v, format),
    });
  }
  return [...counts]
    .map(([text, x]) => ({ text, ...x }))
    .sort((a, b) =>
      a.text === ''
        ? 1
        : b.text === ''
          ? -1
          : a.text.localeCompare(b.text, 'en', { numeric: true }),
    );
}

// The rows each sheet's filter hides, worked out once per recalculation: a filter reads its whole range, and every
// chart on the sheet (twice each, in two locales) and every Column Summary on a Dashboard reads it after each change.
const FILTERED = new WeakMap<Workbook, { version: number; bySheet: Map<string, Set<string>> }>();

export function filteredRowsOf(wb: Workbook, sheetId: string): Set<string> {
  let cache = FILTERED.get(wb);
  if (!cache || cache.version !== wb.version) {
    cache = { version: wb.version, bySheet: new Map() };
    FILTERED.set(wb, cache);
  }
  let rows = cache.bySheet.get(sheetId);
  if (!rows) cache.bySheet.set(sheetId, (rows = filteredOutRows(wb, sheetId)));
  return rows;
}
