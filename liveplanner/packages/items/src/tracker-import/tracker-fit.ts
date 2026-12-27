// A card's fields fit the card's size (docs/specs/026-plan/tracker-import.md "Fields"): an imported card may carry a
// long description and a full checklist that together pass ITEM_FIELDS_BYTES. The description is shortened first
// (never the attachment lines after it), then checklist rows go from the end, until the fields are valid.
import { fieldsWithinBounds, validateFields } from '../fields';
import type { ItemFields } from '../item';
import { ITEM_DESCRIPTION_MAX } from '../limits';
import { cutText } from './tracker-text';

// What stands between a description's own words and the attachment lines after them.
const TAIL_GAP = '\n\n';

type FieldsFit = { fields: ItemFields; shortened: boolean } | null;

// As the api reads a create's fields (write-checks.ts readItemCreate): each value, then their count and size.
function valid(fields: ItemFields): ReturnType<typeof validateFields> {
  const read = validateFields(fields, 'create');
  if (!read.ok) return read;
  const bound = fieldsWithinBounds(read.fields);
  return bound ? { ok: false, error: bound } : read;
}

// A description of at most `max` characters: `text` cut to leave `tail` (the attachment lines) whole after it.
function describe(text: string, tail: string, max: number): string {
  if (!tail) return cutText(text, max);
  const room = max - tail.length - TAIL_GAP.length;
  const kept = text && room > 0 ? cutText(text, room) : '';
  return kept ? `${kept}${TAIL_GAP}${tail}` : tail;
}

// The longest description, by halving, that keeps `fields` within their size.
function fittedDescription(fields: ItemFields, text: string, tail: string, max: number): string {
  let lo = tail.length;
  let hi = max;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const ok = valid({ ...fields, description: describe(text, tail, mid) }).ok;
    if (ok) lo = mid;
    else hi = mid - 1;
  }
  return describe(text, tail, lo);
}

const described = (fields: ItemFields, description: string): ItemFields =>
  description ? { ...fields, description } : fields;

// `input` with `tail`, the attachment lines, at the end of its description, as a create keeps them: what is too long
// or too large is shortened, the description's own words first and `tail` never; null when they are refused for any
// other reason, or do not fit with every other field at its shortest.
export function fitFields(input: ItemFields, tail = ''): FieldsFit {
  const { description: own, ...rest } = input;
  const text = typeof own === 'string' ? own : '';
  const joined = text && tail ? `${text}${TAIL_GAP}${tail}` : text || tail;
  const whole = describe(text, tail, Math.max(tail.length, ITEM_DESCRIPTION_MAX));
  const first = valid(described(rest, whole));
  if (first.ok) return { fields: first.fields, shortened: whole !== joined };
  if (first.error !== 'fields_too_large') return null;
  const fields = described(rest, tail);
  if (valid(fields).ok) {
    const fitted = valid(described(rest, fittedDescription(rest, text, tail, whole.length)));
    if (fitted.ok) return { fields: fitted.fields, shortened: true };
  }
  const rows = Array.isArray(fields['checklist']) ? [...fields['checklist']] : [];
  while (rows.length > 0) {
    rows.pop();
    const next: ItemFields = rows.length
      ? { ...fields, checklist: rows }
      : withoutChecklist(fields);
    const fitted = valid(next);
    if (fitted.ok) return { fields: fitted.fields, shortened: true };
  }
  return null;
}

function withoutChecklist(fields: ItemFields): ItemFields {
  const { checklist: _drop, ...rest } = fields;
  return rest;
}
