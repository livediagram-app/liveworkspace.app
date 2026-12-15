// Card conditions (docs/specs/026-plan/card-conditions.md; blueprint card-conditions.md): one test of a card's own
// field, used by a tab's Show When (a custom tab shows only while it holds) and a state's Entry Rules (a card moves into
// the state only while every one holds). The same function answers for every viewer, the api and the offline store,
// from the card's fields alone (no clock, no time zone, no other card), so everyone sees the same tabs and the same
// refusals. A condition on a field the type no longer has, or of a kind that can't be tested, is broken: it is kept,
// flagged in the type editor, and ignored (the tab shows, the rule lets the card in). Pure.
import type { Item, ItemFields, ItemFieldValue } from './item';
import type { CustomFieldDef, ItemTypeDef, ItemTypeTab } from './item-types';
import { BUILT_IN_FIELD_NAMES } from './built-in-field-labels';
import { PRIORITY_LABELS, isPriority } from './fields';
import { isObj } from './validate';

// What a field is tested as: each kind offers its own operators (CONDITION_OPS).
export const CONDITION_KINDS = [
  'checkbox',
  'choice',
  'multichoice',
  'text',
  'number',
  'date',
  'person',
  'card',
  'status',
  'priority',
  'labels',
] as const;
export type ConditionKind = (typeof CONDITION_KINDS)[number];

export const CONDITION_OP_IDS = [
  'ticked',
  'not_ticked',
  'is',
  'is_not',
  'any_of',
  'empty',
  'not_empty',
  'contains',
  'eq',
  'ne',
  'gt',
  'lt',
  'before',
  'after',
  'includes',
] as const;
export type FieldConditionOp = (typeof CONDITION_OP_IDS)[number];

// The operators each kind offers, in the order the picker lists them (the spec's table).
export const CONDITION_OPS: Readonly<Record<ConditionKind, readonly FieldConditionOp[]>> = {
  checkbox: ['ticked', 'not_ticked'],
  choice: ['is', 'is_not', 'any_of', 'empty', 'not_empty'],
  multichoice: ['is', 'is_not', 'any_of', 'empty', 'not_empty'],
  text: ['not_empty', 'empty', 'contains'],
  number: ['eq', 'ne', 'gt', 'lt', 'empty', 'not_empty'],
  date: ['before', 'after', 'empty', 'not_empty'],
  person: ['not_empty', 'empty', 'includes'],
  card: ['not_empty', 'empty', 'includes'],
  status: ['is', 'is_not', 'any_of'],
  priority: ['is', 'is_not', 'any_of', 'empty', 'not_empty'],
  labels: ['includes', 'empty', 'not_empty'],
};

// How each operator reads in a sentence ("POC Needed is ticked", "Estimate is more than 3").
export const CONDITION_OP_WORDS: Readonly<Record<FieldConditionOp, string>> = {
  ticked: 'is ticked',
  not_ticked: 'is not ticked',
  is: 'is',
  is_not: 'is not',
  any_of: 'is any of',
  empty: 'is empty',
  not_empty: 'is not empty',
  contains: 'contains',
  eq: 'is',
  ne: 'is not',
  gt: 'is more than',
  lt: 'is less than',
  before: 'is before',
  after: 'is after',
  includes: 'includes',
};

// The operators that take no value.
const NO_VALUE: ReadonlySet<FieldConditionOp> = new Set([
  'ticked',
  'not_ticked',
  'empty',
  'not_empty',
]);
export const conditionTakesValue = (op: FieldConditionOp): boolean => !NO_VALUE.has(op);

// The limits on one condition's value, and how many Entry Rules a state holds (blueprint DEFAULTS).
export const CONDITION_TEXT_MAX = 100;
export const CONDITION_ANY_OF_MAX = 20;
export const STATE_ENTRY_CONDITIONS_MAX = 4;

// One test of a card's field: the field by id (a built-in's or a custom field's), the operator, and its value (absent
// for the operators that take none; a list for any_of; a number for eq, ne, gt and lt; a day YYYY-MM-DD for before and
// after; text otherwise: an option, a status id, a priority id, a person or card id, a label).
export interface FieldCondition {
  field: string;
  op: FieldConditionOp;
  value?: string | number | readonly string[];
}

// The tab every type keeps (Overview) and Details never take one: they always show.
export const FIXED_TAB_ID = 't-overview';
export const tabTakesCondition = (tab: Pick<ItemTypeTab, 'id'>): boolean => tab.id !== FIXED_TAB_ID;

const FIELD_PATTERN = /^(?:f-[a-z0-9-]{1,30}|[a-z]{1,20})$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const BUILT_IN_KINDS: Readonly<Record<string, ConditionKind>> = {
  title: 'text',
  description: 'text',
  status: 'status',
  priority: 'priority',
  labels: 'labels',
  assignee: 'person',
  estimate: 'number',
  start: 'date',
  due: 'date',
};

const CUSTOM_KINDS: Readonly<Partial<Record<CustomFieldDef['kind'], ConditionKind>>> = {
  checkbox: 'checkbox',
  choice: 'choice',
  multichoice: 'multichoice',
  text: 'text',
  longtext: 'text',
  number: 'number',
  currency: 'number',
  percent: 'number',
  rating: 'number',
  date: 'date',
  person: 'person',
  card: 'card',
  labels: 'labels',
};

const customOf = (type: Pick<ItemTypeDef, 'custom'>, id: string) =>
  type.custom?.find((f) => f.id === id);

/** What `field` is tested as on `type`, or null: the type lacks it, or its kind can't be tested. */
export function conditionKindOf(
  type: Pick<ItemTypeDef, 'fields' | 'custom'>,
  field: string,
): ConditionKind | null {
  if (!type.fields.includes(field)) return null;
  const custom = customOf(type, field);
  if (custom) return custom.calculation ? null : (CUSTOM_KINDS[custom.kind] ?? null);
  return BUILT_IN_KINDS[field] ?? null;
}

/** The name a card of `type` gives `field`: a custom field's label, the type's own name for a built-in, or its own. */
export function conditionFieldName(
  type: Pick<ItemTypeDef, 'custom' | 'fieldLabels'>,
  field: string,
): string {
  return (
    customOf(type, field)?.label ??
    type.fieldLabels?.[field as keyof typeof BUILT_IN_FIELD_NAMES] ??
    BUILT_IN_FIELD_NAMES[field as keyof typeof BUILT_IN_FIELD_NAMES] ??
    field
  );
}

/** The fields of `type` a condition can test, in its order, with their kinds: what the picker offers. */
export function conditionFieldsOf(
  type: Pick<ItemTypeDef, 'fields' | 'custom' | 'fieldLabels'>,
): { field: string; label: string; kind: ConditionKind }[] {
  return type.fields.flatMap((field) => {
    const kind = conditionKindOf(type, field);
    return kind ? [{ field, label: conditionFieldName(type, field), kind }] : [];
  });
}

/** Whether `c` is broken on `type`: its field is gone, can't be tested, or takes no such operator. Ignored when so. */
export function conditionBroken(
  type: Pick<ItemTypeDef, 'fields' | 'custom'>,
  c: FieldCondition,
): boolean {
  const kind = conditionKindOf(type, c.field);
  return !kind || !CONDITION_OPS[kind].includes(c.op);
}

/** A condition as stored, read: null for anything that is not one (the shape only; the field is checked as used). */
export function readFieldCondition(input: unknown): FieldCondition | null {
  if (!isObj(input)) return null;
  const { field, op, value } = input;
  if (typeof field !== 'string' || !FIELD_PATTERN.test(field)) return null;
  if (typeof op !== 'string' || !(CONDITION_OP_IDS as readonly string[]).includes(op)) return null;
  const o = op as FieldConditionOp;
  if (!conditionTakesValue(o)) return { field, op: o };
  if (o === 'any_of') {
    if (!Array.isArray(value) || value.length < 1 || value.length > CONDITION_ANY_OF_MAX)
      return null;
    const list = value.filter((v): v is string => typeof v === 'string' && v.length > 0);
    if (list.length !== value.length || list.some((v) => v.length > CONDITION_TEXT_MAX))
      return null;
    return { field, op: o, value: [...new Set(list)] };
  }
  if (o === 'eq' || o === 'ne' || o === 'gt' || o === 'lt')
    return typeof value === 'number' && Number.isFinite(value) ? { field, op: o, value } : null;
  if (o === 'before' || o === 'after')
    return typeof value === 'string' && DAY.test(value) ? { field, op: o, value } : null;
  if (typeof value !== 'string' || !value.trim() || value.length > CONDITION_TEXT_MAX) return null;
  return { field, op: o, value };
}

/** A state's Entry Rules as stored, read: each condition read, at most STATE_ENTRY_CONDITIONS_MAX; null when not. */
export function readEntryConditions(
  input: unknown,
  maxStatusLength: number,
): Record<string, FieldCondition[]> | null {
  if (!isObj(input)) return null;
  const out: Record<string, FieldCondition[]> = {};
  for (const [status, list] of Object.entries(input)) {
    if (!status.trim() || status.length > maxStatusLength) return null;
    if (!Array.isArray(list) || list.length > STATE_ENTRY_CONDITIONS_MAX) return null;
    const read: FieldCondition[] = [];
    for (const c of list) {
      const one = readFieldCondition(c);
      if (!one) return null;
      read.push(one);
    }
    if (read.length) out[status] = read;
  }
  return out;
}

const isEmpty = (v: ItemFieldValue | undefined): boolean =>
  v === undefined ||
  v === null ||
  v === false ||
  (typeof v === 'string' && v.trim() === '') ||
  (Array.isArray(v) && v.length === 0);

// The ids (a person's, a card's) or texts (an option, a label) a value holds.
function idsOf(v: ItemFieldValue | undefined): string[] {
  if (v === undefined || v === null) return [];
  if (Array.isArray(v)) return v.flatMap(idsOf);
  if (typeof v === 'string') return [v];
  if (typeof v === 'number') return [String(v)];
  if (typeof v === 'object' && typeof v['id'] === 'string') return [v['id']];
  return [];
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Whether `c` holds for a card whose fields are `fields`, testing its field as `kind`. */
function holdsAs(kind: ConditionKind, c: FieldCondition, fields: Readonly<ItemFields>): boolean {
  const raw = fields[c.field];
  switch (c.op) {
    case 'ticked':
      return raw === true;
    case 'not_ticked':
      return raw !== true;
    case 'empty':
      return isEmpty(raw);
    case 'not_empty':
      return !isEmpty(raw);
    case 'contains':
      return (
        typeof raw === 'string' &&
        typeof c.value === 'string' &&
        raw.toLowerCase().includes(c.value.toLowerCase())
      );
    case 'eq':
    case 'ne':
    case 'gt':
    case 'lt': {
      if (typeof raw !== 'number' || typeof c.value !== 'number') return c.op === 'ne';
      if (c.op === 'eq') return raw === c.value;
      if (c.op === 'ne') return raw !== c.value;
      return c.op === 'gt' ? raw > c.value : raw < c.value;
    }
    case 'before':
    case 'after': {
      if (typeof raw !== 'string' || raw.length < 10 || typeof c.value !== 'string') return false;
      const day = raw.slice(0, 10);
      return c.op === 'before' ? day < c.value : day > c.value;
    }
    case 'is':
    case 'is_not': {
      const has =
        typeof c.value === 'string' &&
        (kind === 'multichoice' ? idsOf(raw) : typeof raw === 'string' ? [raw] : []).some((v) =>
          same(v, c.value as string),
        );
      return c.op === 'is' ? has : !has;
    }
    case 'any_of': {
      const list: readonly string[] = Array.isArray(c.value) ? (c.value as readonly string[]) : [];
      return idsOf(raw).some((v) => list.some((w) => same(v, w)));
    }
    case 'includes':
      return typeof c.value === 'string' && idsOf(raw).some((v) => same(v, c.value as string));
  }
}

/** Whether `c` holds for the card on `type`; a broken condition (conditionBroken) always does, as it is ignored. */
export function conditionMet(
  type: Pick<ItemTypeDef, 'fields' | 'custom'>,
  c: FieldCondition,
  fields: Readonly<ItemFields>,
): boolean {
  const kind = conditionKindOf(type, c.field);
  if (!kind || !CONDITION_OPS[kind].includes(c.op)) return true;
  return holdsAs(kind, c, fields);
}

// ---------------------------------------------------------------- tabs

/** Whether a tab shows on a card with `fields`: always without a condition, on a fixed tab, or with a broken one. */
export function tabShown(
  type: Pick<ItemTypeDef, 'fields' | 'custom'>,
  tab: Pick<ItemTypeTab, 'id' | 'showWhen'>,
  fields: Readonly<ItemFields>,
): boolean {
  if (!tab.showWhen || !tabTakesCondition(tab)) return true;
  return conditionMet(type, tab.showWhen, fields);
}

/** The fields on the type's tabs a card with `fields` does not show: hidden fields keep their values and are never
 *  required (docs/specs/026-plan/card-conditions.md "Hidden tabs keep their values"). */
export function hiddenTabFields(
  type: Pick<ItemTypeDef, 'fields' | 'custom' | 'tabs'>,
  fields: Readonly<ItemFields>,
): ReadonlySet<string> {
  const out = new Set<string>();
  for (const t of type.tabs ?? [])
    if (!tabShown(type, t, fields)) for (const f of t.fields) out.add(f);
  return out;
}

// ---------------------------------------------------------------- entry rules

/** A state's Entry Rules on `type` (none by default). */
export function entryConditionsOf(
  type: Pick<ItemTypeDef, 'entryConditions'>,
  status: string,
): readonly FieldCondition[] {
  return type.entryConditions?.[status] ?? [];
}

/** The Entry Rules of `status` a card with `fields` does not meet, in order; empty when it may move in. */
export function unmetEntryConditions(
  type: Pick<ItemTypeDef, 'fields' | 'custom' | 'entryConditions'>,
  status: string,
  fields: Readonly<ItemFields>,
): FieldCondition[] {
  return entryConditionsOf(type, status).filter((c) => !conditionMet(type, c, fields));
}

// ---------------------------------------------------------------- words

/** A condition's value as words: a priority by its label, a status by its name, a list joined with "or". */
function valueWords(kind: ConditionKind | null, c: FieldCondition, names: ConditionNames): string {
  const word = (v: string | number): string => {
    if (typeof v === 'number') return String(v);
    if (kind === 'priority' && isPriority(v)) return PRIORITY_LABELS[v];
    if (kind === 'status') return names.status?.(v) ?? v;
    if (kind === 'person') return names.person?.(v) ?? v;
    if (kind === 'card') return names.card?.(v) ?? v;
    return v;
  };
  if (c.value === undefined) return '';
  if (Array.isArray(c.value)) return (c.value as readonly string[]).map(word).join(' or ');
  return word(c.value as string | number);
}

// How a status, a person or a card is named in words; each absent says its id.
export type ConditionNames = {
  status?: (id: string) => string | undefined;
  person?: (id: string) => string | undefined;
  card?: (id: string) => string | undefined;
};

/** "POC Needed is ticked", "Priority is any of High or Urgent", "Estimate is more than 3". */
export function conditionText(
  type: Pick<ItemTypeDef, 'fields' | 'custom' | 'fieldLabels'>,
  c: FieldCondition,
  names: ConditionNames = {},
): string {
  const value = valueWords(conditionKindOf(type, c.field), c, names);
  const quoted = c.op === 'contains' ? `"${value}"` : value;
  return `${conditionFieldName(type, c.field)} ${CONDITION_OP_WORDS[c.op]}${value ? ` ${quoted}` : ''}`;
}

/** The refusal a move into a state meets: "Can't move into POC until POC Needed is ticked". */
export function entryRefusalText(
  type: Pick<ItemTypeDef, 'fields' | 'custom' | 'fieldLabels'>,
  unmet: readonly FieldCondition[],
  stateName?: string,
  names: ConditionNames = {},
): string {
  const words = unmet.map((c) => conditionText(type, c, names));
  const list =
    words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0];
  return `Can't move into ${stateName ?? 'that state'} until ${list}`;
}

// ---------------------------------------------------------------- the one check

/** The Entry Rules a write breaks moving `next` into its status (the api's and the offline store's one check): only a
 *  change of status into a state is refused, never an undo or redo, a card put back from the Trash, a move to the Trash,
 *  or a card staying where it is. Empty when it may. */
export function entryConditionsRefused(
  type: Pick<ItemTypeDef, 'fields' | 'custom' | 'entryConditions'>,
  next: Pick<Item, 'fields'>,
  before: Pick<Item, 'fields'>,
  opts: { undo: boolean; restored: boolean; trashed: boolean },
): FieldCondition[] {
  const status = next.fields['status'];
  if (opts.undo || opts.restored || opts.trashed || typeof status !== 'string' || !status)
    return [];
  if (before.fields['status'] === status) return [];
  return unmetEntryConditions(type, status, next.fields);
}
