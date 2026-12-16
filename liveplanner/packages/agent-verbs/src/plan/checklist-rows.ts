// A checklist as the CLI's --fields writes it (docs/specs/015-api/cli.md "More of change_items"): `--fields` hands every
// value over as text, or as the JSON it parsed to, so a Checklist field is read here, before the rows are held to
// their limits (50 rows of 200 characters, which the item store checks as ever): a JSON list of {text, done} rows
// (done left out is not done, a bare string is a row), or one row per line, each not done.
import { fieldKeyOf, type ItemTypeDef } from '@liveplanner/items';

export const CHECKLIST_FORMS =
  'a JSON list of rows ([{"text":"Ship it","done":false}]), or one row per line, each not done';

type Row = { text: string; done: boolean };

// A row as written, or undefined when it is neither a string nor an object with a `text`.
function rowOf(entry: unknown): Row | undefined {
  if (typeof entry === 'string') return { text: entry.trim(), done: false };
  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) return undefined;
  const { text, done } = entry as { text?: unknown; done?: unknown };
  if (typeof text !== 'string' || (done !== undefined && typeof done !== 'boolean'))
    return undefined;
  return { text, done: done === true };
}

// The rows a value gives, `null` when it is not a form a checklist takes, or the value itself where it is a blank
// (a clear, which the field's own rules read).
function rowsOf(value: unknown): Row[] | null | 'blank' {
  if (value === null) return 'blank';
  if (typeof value === 'string') {
    const rows = value
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '')
      .map((text) => ({ text, done: false }));
    return rows.length ? rows : 'blank';
  }
  if (!Array.isArray(value)) return null;
  const rows: Row[] = [];
  for (const entry of value) {
    const row = rowOf(entry);
    if (!row) return null;
    rows.push(row);
  }
  return rows;
}

// `input` with each Checklist field's value turned into rows. A value in neither form is refused, naming both;
// a blank one is left as it is.
export function withChecklistRows(
  input: Readonly<Record<string, unknown>>,
  type: ItemTypeDef,
  refuse: (message: string) => never,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [rawKey, value] of Object.entries(input)) {
    const named = fieldKeyOf(rawKey, type);
    const field = named.ok ? type.custom?.find((f) => f.id === named.key) : undefined;
    const isChecklist = named.ok && (named.key === 'checklist' || field?.kind === 'checklist');
    if (!isChecklist) {
      out[rawKey] = value;
      continue;
    }
    const rows = rowsOf(value);
    if (rows === null) refuse(`${field?.label ?? 'Checklist'} takes ${CHECKLIST_FORMS}.`);
    out[rawKey] = rows === 'blank' ? (typeof value === 'string' ? '' : value) : rows;
  }
  return out;
}
