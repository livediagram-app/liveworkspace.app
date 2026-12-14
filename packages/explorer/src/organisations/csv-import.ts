// Import From CSV's file side (liveworkspace/docs/specs/003-accounts/organisations.md "Importing people from a CSV"):
// the CSV read left to right, one character at a time (never a backtracking pattern, so no file can make it slow), the
// header row matched to the five columns, the file's own refusals, the template, the skipped rows file and the
// reasons in words. Accounts checks each row; this only reads the file.

import type { ImportRowInput, ImportRowOutcome } from '../data/teams';

/** The most rows one import takes: accounts refuses more too. */
export const MAX_IMPORT_ROWS = 1000;
/** The largest file read: 1,000 rows of five columns fit in far less. */
export const MAX_IMPORT_BYTES = 1024 * 1024;

/** The columns, as the template names them. */
export const IMPORT_COLUMNS = ['First Name', 'Last Name', 'Email Address', 'Team', 'Role'] as const;
type Column = (typeof IMPORT_COLUMNS)[number];
/** The two a file can't do without. */
export const REQUIRED_COLUMNS: readonly Column[] = ['Email Address', 'Team'];

const FIELD: Record<Column, keyof Omit<ImportRowInput, 'row'>> = {
  'First Name': 'firstName',
  'Last Name': 'lastName',
  'Email Address': 'email',
  Team: 'team',
  Role: 'role',
};

/** A header cell as compared: lower case, with spaces, `-` and `_` dropped ("EMAIL_ADDRESS" is "emailaddress"). */
export function headerKey(cell: string): string {
  let key = '';
  for (const ch of cell.toLowerCase()) {
    if (ch === ' ' || ch === '-' || ch === '_' || ch === '\t' || ch === ' ') continue;
    key += ch;
  }
  return key;
}

const KEYED = new Map(IMPORT_COLUMNS.map((c) => [headerKey(c), c]));

/** The separator the header row (the first line, quotes skipped) holds most of: `,` unless `;` or a tab outnumbers it. */
function separatorOf(text: string): string {
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === '\n' || ch === '\r')) break;
    else if (!quoted && (ch === ',' || ch === ';' || ch === '\t')) counts[ch]++;
  }
  const most = Math.max(counts[';'], counts['\t']);
  if (counts[','] >= most) return ',';
  return counts[';'] >= counts['\t'] ? ';' : '\t';
}

/** One record of the file: its cells, and its row number as a spreadsheet counts records (the first is 1). */
export type CsvRecord = { row: number; cells: string[] };

/**
 * The records of a CSV (RFC 4180, leniently): commas between fields (or the semicolons or tabs a header row holds more
 * of, as Excel saves CSV where a comma is the decimal mark), `"` around a field that holds separators, line breaks or
 * doubled quotes, CRLF, LF or CR line ends, and a UTF-8 byte order mark dropped. A quote opens a quoted field only at
 * the field's start; inside one it is text, so a stray quote never runs on over the rows after it. A record of empty
 * cells is left out, though it keeps its number, so a row number is the one the spreadsheet shows. One pass, left to
 * right.
 */
export function parseCsv(text: string): CsvRecord[] {
  const sep = separatorOf(text);
  const records: CsvRecord[] = [];
  let cells: string[] = [];
  let field = '';
  let quoted = false;
  let row = 1;
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const endRecord = () => {
    cells.push(field);
    if (cells.some((c) => c.trim() !== '')) records.push({ row, cells });
    cells = [];
    field = '';
    row++;
  };
  for (; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
      continue;
    }
    if (ch === '"' && field === '') {
      quoted = true;
    } else if (ch === sep) {
      cells.push(field);
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      endRecord();
    } else field += ch;
  }
  if (field !== '' || cells.length > 0) endRecord();
  return records;
}

/** A header cell as the dialog shows it: one of the five, or another the file has, which is ignored. */
export type FileColumn = { name: string; known: Column | null };

export type PeopleFile =
  | { ok: true; rows: ImportRowInput[]; columns: FileColumn[] }
  | { ok: false; error: 'missing_columns'; missing: Column[]; columns: FileColumn[] }
  | { ok: false; error: 'empty' }
  | { ok: false; error: 'too_many'; count: number };

/** The file's people: the header row matched to the columns, then one row a person. Its own refusals first. */
export function readPeopleFile(text: string): PeopleFile {
  const [header, ...records] = parseCsv(text);
  const columns: FileColumn[] = (header?.cells ?? []).map((cell) => ({
    name: cell.trim(),
    known: KEYED.get(headerKey(cell)) ?? null,
  }));
  const at = new Map<Column, number>();
  columns.forEach((c, index) => {
    if (c.known && !at.has(c.known)) at.set(c.known, index);
  });
  const missing = REQUIRED_COLUMNS.filter((c) => !at.has(c));
  if (missing.length > 0) {
    return { ok: false, error: 'missing_columns', missing, columns: columns.filter((c) => c.name) };
  }
  if (records.length === 0) return { ok: false, error: 'empty' };
  if (records.length > MAX_IMPORT_ROWS)
    return { ok: false, error: 'too_many', count: records.length };
  const rows = records.map(({ row, cells }) => {
    const out: ImportRowInput = { row, firstName: '', lastName: '', email: '', team: '', role: '' };
    for (const [column, index] of at) out[FIELD[column]] = (cells[index] ?? '').trim();
    return out;
  });
  return { ok: true, rows, columns };
}

/** The template Download Template saves: the header row alone, so nothing in it is imported by mistake. */
export const TEMPLATE_CSV = `${IMPORT_COLUMNS.join(',')}\r\n`;
export const TEMPLATE_NAME = 'people-template.csv';

// A cell a spreadsheet would run as a formula is opened with an apostrophe (the audit export's rule).
const FORMULA_START = new Set(['=', '+', '-', '@', '\t', '\r']);

/** One CSV cell: formula-safe, and quoted when it holds a quote, a comma or a line break. */
export function csvCell(value: string): string {
  const safe = value && FORMULA_START.has(value[0]!) ? `'${value}` : value;
  let needs = false;
  for (const ch of safe) if (ch === '"' || ch === ',' || ch === '\n' || ch === '\r') needs = true;
  return needs ? `"${safe.split('"').join('""')}"` : safe;
}

/** The skipped rows as the file had them, with a Reason column, for Download Skipped Rows. */
export function skippedRowsCsv(rows: readonly ImportRowOutcome[], organisation: string): string {
  const lines = [[...IMPORT_COLUMNS, 'Row', 'Reason']];
  for (const r of rows) {
    if (r.outcome !== 'skip') continue;
    lines.push([
      r.firstName,
      r.lastName,
      r.email,
      r.team,
      r.role,
      String(r.row),
      skipReason(r, organisation),
    ]);
  }
  return lines.map((line) => line.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** Why a row is skipped, in the report's words. */
export function skipReason(r: ImportRowOutcome, organisation: string): string {
  const team = r.teamName || r.team;
  switch (r.reason) {
    case 'email_invalid':
      return r.email ? 'Email Address isn’t valid' : 'No Email Address';
    case 'team_missing':
      return 'No Team';
    case 'team_not_found':
      return `${team} isn’t a team in ${organisation}`;
    case 'team_ambiguous':
      return `Two teams are named ${team}`;
    case 'role_invalid':
      return `${r.role} isn’t a team role. Use Member or Admin.`;
    case 'duplicate':
      return `Same person and team as row ${r.duplicateOf ?? ''}`.trim();
    case 'already_in_team':
      return `Already in ${team}`;
    case 'email_domain_restricted':
      return `${r.domain || 'That domain'} is outside ${organisation}’s domains`;
    case 'team_full':
      return `${team} is full: a team holds 200 people and invitations`;
    case 'organisation_team_limit':
      return `${organisation} has 200 teams, the most it can`;
    case 'team_failed':
      return `${team} couldn’t be saved. Import this row again.`;
    default:
      return 'Skipped';
  }
}

/** A file's size as the dialog shows it ("3 KB", at least 1). */
export function fileSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024)).toLocaleString()} KB`;
}

const NUMBER_WORDS = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** How many files a file too big splits into, in words ("two files"). */
export function splitInto(count: number): string {
  const files = Math.ceil(count / MAX_IMPORT_ROWS);
  return `${NUMBER_WORDS[files - 2] ?? files.toLocaleString()} files`;
}
