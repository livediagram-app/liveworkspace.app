// Data-linked shapes (docs/specs/009-elements/data-links.md, blueprint data-links.md): a shape following one record
// of a liveplanner plan (a Sheet row, a row by a key column, or a Board card), its rules that colour it from the
// record's values, and the fields its label and badge show. The link holds no values: those are read live on each
// reader's own access (liveworkspace/docs/specs/004-index/plan-records.md).

import type { BorderStroke } from '@liveworkspace/model-core/border-style';
import { isRecord } from '@liveworkspace/model-core/is-record';
import { inkOn } from './colors';

export type DataLinkSource =
  | { kind: 'row'; sheetId: string; row: string }
  | { kind: 'key'; sheetId: string; column: string; value: string }
  | { kind: 'card'; boardId: string; card: string };

export type DataRuleOp = 'is' | 'isNot' | 'contains' | 'above' | 'below' | 'empty' | 'filled';
export const DATA_RULE_OPS: readonly DataRuleOp[] = [
  'is',
  'isNot',
  'contains',
  'above',
  'below',
  'empty',
  'filled',
];
// Ops that take no value.
export const VALUELESS_OPS: ReadonlySet<DataRuleOp> = new Set(['empty', 'filled']);

export type DataLook = { fill?: string; stroke?: string; thick?: true };
export type DataRule = { field: string; op: DataRuleOp; value?: string; look: DataLook };

// The shape's own colours when it was linked: what no rule matching puts back.
export type DataLinkBase = {
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: BorderStroke;
  textColor?: string;
};

export type ShapeDataLink = {
  plan: string;
  source: DataLinkSource;
  rules: DataRule[];
  label?: string;
  badge?: string;
  base: DataLinkBase;
  // The rule whose look the shape's own colours carry now; absent: its own (`base`).
  shown?: number;
};

export const DATA_RULES_MAX = 12;
export const DATA_LINK_ID_MAX = 64;
export const DATA_LINK_TEXT_MAX = 200;
export const DATA_LOOK_COLOUR_MAX = 32;

const BORDER_STROKES: readonly BorderStroke[] = ['none', 'thin', 'medium', 'thick', 'extra-thick'];

const isId = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= DATA_LINK_ID_MAX;
const isText = (v: unknown): v is string => typeof v === 'string' && v.length <= DATA_LINK_TEXT_MAX;
const isField = (v: unknown): v is string => isText(v) && v.length > 0;

// A colour as a fill or border stores it: `#`, letters, digits and `-`, checked by a scan (no pattern).
export function isLookColour(v: unknown): v is string {
  if (typeof v !== 'string' || v.length === 0 || v.length > DATA_LOOK_COLOUR_MAX) return false;
  for (let i = 0; i < v.length; i++) {
    const ch = v.charCodeAt(i);
    const ok =
      ch === 35 || // #
      ch === 45 || // -
      (ch >= 48 && ch <= 57) ||
      (ch >= 65 && ch <= 90) ||
      (ch >= 97 && ch <= 122);
    if (!ok) return false;
  }
  return true;
}

function isSource(v: unknown): v is DataLinkSource {
  if (!isRecord(v)) return false;
  if (v.kind === 'row') return isId(v.sheetId) && isId(v.row);
  if (v.kind === 'key') return isId(v.sheetId) && isField(v.column) && isText(v.value);
  if (v.kind === 'card') return isId(v.boardId) && isId(v.card);
  return false;
}

function isLook(v: unknown): v is DataLook {
  if (!isRecord(v)) return false;
  return (
    (v.fill === undefined || isLookColour(v.fill)) &&
    (v.stroke === undefined || isLookColour(v.stroke)) &&
    (v.thick === undefined || v.thick === true)
  );
}

function isRule(v: unknown): v is DataRule {
  return (
    isRecord(v) &&
    isField(v.field) &&
    DATA_RULE_OPS.includes(v.op as DataRuleOp) &&
    (v.value === undefined || isText(v.value)) &&
    isLook(v.look)
  );
}

function isBase(v: unknown): v is DataLinkBase {
  return (
    isRecord(v) &&
    (v.fillColor === undefined || isLookColour(v.fillColor)) &&
    (v.strokeColor === undefined || isLookColour(v.strokeColor)) &&
    (v.textColor === undefined || isLookColour(v.textColor)) &&
    (v.strokeWidth === undefined || BORDER_STROKES.includes(v.strokeWidth as BorderStroke))
  );
}

export function isShapeDataLink(v: unknown): v is ShapeDataLink {
  if (!isRecord(v) || !isId(v.plan) || !isSource(v.source) || !isBase(v.base)) return false;
  const { rules } = v;
  if (!Array.isArray(rules) || rules.length > DATA_RULES_MAX || !rules.every(isRule)) return false;
  if (v.label !== undefined && !isField(v.label)) return false;
  if (v.badge !== undefined && !isField(v.badge)) return false;
  if (
    v.shown !== undefined &&
    !(Number.isInteger(v.shown) && (v.shown as number) >= 0 && (v.shown as number) < rules.length)
  )
    return false;
  return true;
}

// The leading number of a value ("940 ms" is 940, "-1,250.5%" is -1250.5), or null with none. A left-to-right scan,
// linear in the text: no regular expression, so no long value can make it slow.
export function leadingNumber(text: string): number | null {
  let i = 0;
  const n = text.length;
  while (i < n && (text[i] === ' ' || text[i] === '\t')) i++;
  let sign = 1;
  if (i < n && (text[i] === '-' || text[i] === '+')) {
    if (text[i] === '-') sign = -1;
    i++;
  }
  let whole = 0;
  let digits = 0;
  for (; i < n; i++) {
    const ch = text.charCodeAt(i);
    if (ch >= 48 && ch <= 57) {
      whole = whole * 10 + (ch - 48);
      digits++;
    } else if (ch === 44 && digits > 0) {
      // A group mark between digits.
      continue;
    } else break;
  }
  let frac = 0;
  let scale = 1;
  if (i < n && text[i] === '.') {
    for (i++; i < n; i++) {
      const ch = text.charCodeAt(i);
      if (ch < 48 || ch > 57) break;
      frac = frac * 10 + (ch - 48);
      scale *= 10;
      digits++;
    }
  }
  if (digits === 0) return null;
  const value = sign * (whole + frac / scale);
  return Number.isFinite(value) ? value : null;
}

const norm = (s: string) => s.trim().toLowerCase();

export function ruleMatches(rule: DataRule, value: string): boolean {
  const want = rule.value ?? '';
  switch (rule.op) {
    case 'is':
      return norm(value) === norm(want);
    case 'isNot':
      return norm(value) !== norm(want);
    case 'contains':
      return norm(want) !== '' && norm(value).includes(norm(want));
    case 'above':
    case 'below': {
      const a = leadingNumber(value);
      const b = leadingNumber(want);
      if (a === null || b === null) return false;
      return rule.op === 'above' ? a > b : a < b;
    }
    case 'empty':
      return value.trim() === '';
    case 'filled':
      return value.trim() !== '';
  }
}

// What a read hands evaluation: the plan-records read's shape, kept here so the document package needs no client.
export type DataRecordsRead = {
  fields: readonly string[];
  records: readonly { id: string; n: string; values: readonly string[] }[];
};
export type DataRecord = DataRecordsRead['records'][number];

// A read's records found by id and by `column|value` (key links), built once per read.
export type DataRecordIndex = {
  read: DataRecordsRead;
  byId: Map<string, DataRecord>;
  byKey: (column: string, value: string) => DataRecord | undefined;
};

export function indexRecords(read: DataRecordsRead): DataRecordIndex {
  const byId = new Map<string, DataRecord>();
  for (const r of read.records) byId.set(r.id, r);
  const keyMaps = new Map<number, Map<string, DataRecord>>();
  return {
    read,
    byId,
    byKey(column, value) {
      const at = read.fields.indexOf(column);
      if (at < 0) return undefined;
      let map = keyMaps.get(at);
      if (!map) {
        map = new Map();
        for (const r of read.records) {
          const k = norm(r.values[at] ?? '');
          if (k && !map.has(k)) map.set(k, r);
        }
        keyMaps.set(at, map);
      }
      return map.get(norm(value));
    },
  };
}

export function recordOf(link: ShapeDataLink, index: DataRecordIndex): DataRecord | null {
  const s = link.source;
  if (s.kind === 'row') return index.byId.get(s.row) ?? null;
  if (s.kind === 'card') return index.byId.get(s.card) ?? null;
  return index.byKey(s.column, s.value) ?? null;
}

export type DataLinkEval = {
  record: DataRecord | null;
  // The first rule that matches, or -1.
  matched: number;
  look: DataLook | null;
  label: string | null;
  badge: string | null;
};

const fieldValue = (read: DataRecordsRead, record: DataRecord, field: string | undefined) => {
  if (!field) return null;
  const at = read.fields.indexOf(field);
  return at < 0 ? null : (record.values[at] ?? '');
};

export function evaluateDataLink(link: ShapeDataLink, index: DataRecordIndex): DataLinkEval {
  const record = recordOf(link, index);
  if (!record) return { record: null, matched: -1, look: null, label: null, badge: null };
  const { read } = index;
  let matched = -1;
  for (let i = 0; i < link.rules.length; i++) {
    const rule = link.rules[i]!;
    const value = fieldValue(read, record, rule.field);
    if (value !== null && ruleMatches(rule, value)) {
      matched = i;
      break;
    }
  }
  return {
    record,
    matched,
    look: matched >= 0 ? link.rules[matched]!.look : null,
    label: fieldValue(read, record, link.label),
    badge: fieldValue(read, record, link.badge),
  };
}

// The ink a rule's fill carries: whichever of near-black and white reads on it (inkOn), so a pale Status Colours
// tint keeps dark text in the dark appearance and in a dark export too; none for a rule with no solid fill.
export function lookInk(look: DataLook | null | undefined): string | undefined {
  const fill = look?.fill;
  return fill && fill.length === 7 && fill[0] === '#' ? inkOn(fill) : undefined;
}

// The shape fields a match writes: the rule's look over `base`, with the ink that reads on its fill; -1 is `base`
// itself. A field absent is deleted.
export function lookFields(link: ShapeDataLink, matched: number): DataLinkBase {
  const look = matched >= 0 ? link.rules[matched]?.look : undefined;
  const out: DataLinkBase = {};
  const fill = look?.fill ?? link.base.fillColor;
  const stroke = look?.stroke ?? link.base.strokeColor;
  const width = look?.thick ? 'thick' : link.base.strokeWidth;
  const text = lookInk(look) ?? link.base.textColor;
  if (fill !== undefined) out.fillColor = fill;
  if (stroke !== undefined) out.strokeColor = stroke;
  if (width !== undefined) out.strokeWidth = width;
  if (text !== undefined) out.textColor = text;
  return out;
}

type Colourable = {
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: BorderStroke;
  textColor?: string;
};

// The element with a match's look applied (and `shown` recorded), or the element itself when it already carries it.
export function withMatchedLook<T extends Colourable & { dataLink?: ShapeDataLink }>(
  el: T,
  matched: number,
): T {
  const link = el.dataLink;
  if (!link) return el;
  const shown = link.shown ?? -1;
  if (shown === matched) return el;
  const next: T = { ...el };
  delete next.fillColor;
  delete next.strokeColor;
  delete next.strokeWidth;
  delete next.textColor;
  Object.assign(next, lookFields(link, matched));
  const nextLink: ShapeDataLink = { ...link };
  if (matched >= 0) nextLink.shown = matched;
  else delete nextLink.shown;
  next.dataLink = nextLink;
  return next;
}

// The shape's own colours now, as a link's `base`.
export function baseOf(el: Colourable): DataLinkBase {
  const base: DataLinkBase = {};
  if (el.fillColor !== undefined) base.fillColor = el.fillColor;
  if (el.strokeColor !== undefined) base.strokeColor = el.strokeColor;
  if (el.strokeWidth !== undefined) base.strokeWidth = el.strokeWidth;
  if (el.textColor !== undefined) base.textColor = el.textColor;
  return base;
}

// A soft tint of a `#rrggbb` colour (a tenth of it over white), for a fill from a choice's colour.
export function softTint(hex: string): string {
  if (hex.length !== 7 || hex[0] !== '#') return hex;
  const n = Number.parseInt(hex.slice(1), 16);
  if (!Number.isFinite(n)) return hex;
  const mix = (c: number) => Math.round(255 - (255 - c) * 0.1);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// The Status Colours preset (data-links.md "Data Rules"): one rule per choice of the field, in its own colour, or the
// usual three when the plan gives no choices.
export function statusColourRules(
  field: string,
  choices: readonly { v: string; c?: string }[] = [],
): DataRule[] {
  const coloured = choices.filter((c) => c.c && isLookColour(c.c) && c.v.trim() !== '');
  if (coloured.length > 0)
    return coloured.slice(0, DATA_RULES_MAX).map((c) => ({
      field,
      op: 'is',
      value: c.v,
      look: { fill: softTint(c.c!), stroke: c.c! },
    }));
  return [
    { field, op: 'is', value: 'Up', look: { fill: '#ecfdf5', stroke: '#10b981' } },
    { field, op: 'is', value: 'Degraded', look: { fill: '#fffbeb', stroke: '#f59e0b' } },
    { field, op: 'is', value: 'Down', look: { fill: '#fff1f2', stroke: '#e11d48', thick: true } },
  ];
}

// A rule as a sentence, for the row card ("Status is Down").
const OP_WORDS: Record<DataRuleOp, string> = {
  is: 'is',
  isNot: 'is not',
  contains: 'contains',
  above: 'is above',
  below: 'is below',
  empty: 'is empty',
  filled: 'is filled',
};
export const dataRuleOpWords = (op: DataRuleOp) => OP_WORDS[op];
export function dataRuleSentence(rule: DataRule): string {
  return VALUELESS_OPS.has(rule.op)
    ? `${rule.field} ${OP_WORDS[rule.op]}`
    : `${rule.field} ${OP_WORDS[rule.op]} ${rule.value ?? ''}`.trimEnd();
}

// The elements with every data link dropped and their colours kept as they are: exports, the Library, templates.
export function withoutDataLinks<T extends object>(elements: readonly T[]): T[] {
  let changed = false;
  const out = elements.map((el) => {
    if (!('dataLink' in el) || el.dataLink === undefined) return el;
    changed = true;
    const { dataLink: _drop, ...rest } = el as T & { dataLink?: unknown };
    return rest as T;
  });
  return changed ? out : (elements as T[]);
}
