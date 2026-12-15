// Card conditions as an agent gives and reads them (docs/specs/026-plan/card-conditions.md "Agents"): a tab's
// showWhen and a state's Entry Rules, fields by name, a status by its column's name, a priority by its name. Each is
// checked against the type as the change leaves it, and refused with what it can be.
import type { ItemTypeDef } from './item-types';
import type { PlanStatusName } from './plan-outline';
import { fieldKeyOf, resolveStatus } from './plan-names';
import { PRIORITIES, PRIORITY_LABELS } from './fields';
import { statusKey } from './status-names';
import {
  CONDITION_OPS,
  CONDITION_OP_WORDS,
  STATE_ENTRY_CONDITIONS_MAX,
  conditionFieldName,
  conditionFieldsOf,
  conditionKindOf,
  conditionTakesValue,
  conditionText,
  readFieldCondition,
  type ConditionKind,
  type FieldConditionOp,
  type FieldCondition,
} from './field-conditions';
import type { FaceRead } from './type-change-face';

// A condition as an agent writes it.
export interface ConditionInput {
  field: string;
  op: string;
  value?: string | number | readonly string[] | undefined;
}

// A state's Entry Rules as an agent writes them: the state by column name, its whole list (empty clears it).
export interface EntryRulesInput {
  state: string;
  rules: readonly ConditionInput[];
}

const no = (message: string): { ok: false; message: string } => ({ ok: false, message });

// An operator by id or by its words ("ticked", "is ticked", "is_not", ">").
const SYMBOLS: Readonly<Record<string, FieldConditionOp>> = {
  '=': 'eq',
  '==': 'eq',
  '!=': 'ne',
  '>': 'gt',
  '<': 'lt',
};
function opOf(input: string, kind: ConditionKind): FieldConditionOp | null {
  const raw = input.trim();
  if (SYMBOLS[raw]) return SYMBOLS[raw];
  const k = statusKey(raw);
  const offered = CONDITION_OPS[kind];
  return (
    offered.find((op) => statusKey(op) === k) ??
    offered.find((op) => statusKey(CONDITION_OP_WORDS[op]) === k) ??
    null
  );
}

// One value as stored: a status by its id, a priority by its id, anything else as given.
function storedValue(
  kind: ConditionKind,
  value: string,
  statuses: readonly PlanStatusName[],
): FaceRead<string> {
  if (kind === 'status') {
    const named = resolveStatus(value, statuses);
    return named.ok ? { ok: true, value: named.status } : no(named.message);
  }
  if (kind === 'priority') {
    const k = statusKey(value);
    const id = PRIORITIES.find((p) => p === k || statusKey(PRIORITY_LABELS[p]) === k);
    return id ? { ok: true, value: id } : no(`Priority is one of ${PRIORITIES.join(', ')}.`);
  }
  return { ok: true, value };
}

/** `input` read against `type` as the change leaves it: the condition, or why not. */
export function conditionFrom(
  input: ConditionInput,
  type: ItemTypeDef,
  statuses: readonly PlanStatusName[],
): FaceRead<FieldCondition> {
  const named = fieldKeyOf(input.field, type);
  if (!named.ok || !type.fields.includes(named.key))
    return no(`${type.label} cards have no "${input.field}".`);
  const kind = conditionKindOf(type, named.key);
  if (!kind)
    return no(
      `${conditionFieldName(type, named.key)} can't be tested. Fields a condition can test: ${conditionFieldsOf(
        type,
      )
        .map((f) => f.label)
        .join(', ')}.`,
    );
  const op = opOf(input.op, kind);
  if (!op)
    return no(`${conditionFieldName(type, named.key)} takes ${CONDITION_OPS[kind].join(', ')}.`);
  let value: FieldCondition['value'];
  if (conditionTakesValue(op)) {
    const given = input.value;
    if (op === 'any_of') {
      const list = Array.isArray(given) ? given : given === undefined ? [] : [String(given)];
      const read: string[] = [];
      for (const v of list) {
        const one = storedValue(kind, String(v), statuses);
        if (!one.ok) return one;
        read.push(one.value);
      }
      value = read;
    } else if (op === 'eq' || op === 'ne' || op === 'gt' || op === 'lt') {
      value = typeof given === 'string' && given.trim() !== '' ? Number(given) : (given as number);
    } else if (typeof given === 'string') {
      const one = storedValue(kind, given, statuses);
      if (!one.ok) return one;
      value = one.value;
    } else value = given as FieldCondition['value'];
  }
  const read = readFieldCondition({
    field: named.key,
    op,
    ...(value !== undefined ? { value } : {}),
  });
  if (!read)
    return no(
      `${conditionFieldName(type, named.key)} ${CONDITION_OP_WORDS[op]} needs ${valueRule(op)}.`,
    );
  return { ok: true, value: read };
}

function valueRule(op: FieldConditionOp): string {
  if (op === 'any_of') return 'a list of 1 to 20 values';
  if (op === 'eq' || op === 'ne' || op === 'gt' || op === 'lt') return 'a number';
  if (op === 'before' || op === 'after') return 'a day, YYYY-MM-DD';
  return 'a value of 1 to 100 characters';
}

/** `type` with the Entry Rules `input` gives, each state's list replaced (empty clears it). */
export function withEntryRules(
  type: ItemTypeDef,
  input: readonly EntryRulesInput[],
  statuses: readonly PlanStatusName[],
): FaceRead<ItemTypeDef> {
  const next: Record<string, readonly FieldCondition[]> = { ...type.entryConditions };
  for (const s of input) {
    const state = resolveStatus(s.state, statuses);
    if (!state.ok) return no(state.message);
    if (s.rules.length > STATE_ENTRY_CONDITIONS_MAX)
      return no(`A state has up to ${STATE_ENTRY_CONDITIONS_MAX} Entry Rules.`);
    const rules: FieldCondition[] = [];
    for (const r of s.rules) {
      const read = conditionFrom(r, type, statuses);
      if (!read.ok) return read;
      rules.push(read.value);
    }
    if (rules.length) next[state.status] = rules;
    else delete next[state.status];
  }
  const { entryConditions: _old, ...rest } = type;
  return { ok: true, value: Object.keys(next).length ? { ...rest, entryConditions: next } : rest };
}

// A condition as an agent reads it back: field by name, a status by its column's name, and its words.
export type ListedCondition = {
  field: string;
  op: FieldConditionOp;
  value?: string | number | string[];
  text: string;
};
export function listedCondition(
  type: ItemTypeDef,
  c: FieldCondition,
  statuses: readonly PlanStatusName[],
): ListedCondition {
  const statusName = (id: string) => statuses.find((s) => s.status === id)?.name;
  const kind = conditionKindOf(type, c.field);
  const shown = (v: string) => (kind === 'status' ? (statusName(v) ?? v) : v);
  return {
    field: conditionFieldName(type, c.field),
    op: c.op,
    ...(c.value === undefined
      ? {}
      : {
          value: Array.isArray(c.value)
            ? (c.value as readonly string[]).map(shown)
            : typeof c.value === 'string'
              ? shown(c.value)
              : (c.value as number),
        }),
    text: conditionText(type, c, { status: statusName }),
  };
}
