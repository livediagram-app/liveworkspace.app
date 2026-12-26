'use client';

// One card condition, built (docs/specs/026-plan/card-conditions.md "Conditions"): a field of the type, an operator
// for its kind, and a value when the operator takes one. Shared by a tab's Show When and a state's Entry Rules. Only
// fields a condition can test are offered; a condition whose field is gone keeps its place, named as gone, until it
// is changed or removed. Edits a draft, which may be incomplete (a value still to pick): `conditionComplete` says so.
import { useId } from 'react';
import {
  CONDITION_ANY_OF_MAX,
  CONDITION_OPS,
  CONDITION_OP_WORDS,
  CONDITION_TEXT_MAX,
  PRIORITIES,
  PRIORITY_LABELS,
  conditionFieldsOf,
  conditionKindOf,
  conditionTakesValue,
  linkTypesOf,
  readFieldCondition,
  type ConditionKind,
  type FieldConditionOp,
  type FieldCondition,
  type Item,
  type ItemPerson,
  type ItemTypeDef,
} from '@liveplanner/items';
import { CloseIcon, DateInput, Select, TextInput } from '@liveplanner/ui';
import { ICON_BUTTON } from './ItemTypeFieldForms';

type ConditionType = Pick<ItemTypeDef, 'fields' | 'custom' | 'fieldLabels'>;

// What the value pickers offer: the plan's states, people and cards.
export type ConditionChoices = {
  statuses: readonly { status: string; name: string }[];
  people: readonly ItemPerson[];
  cards?: ReadonlyMap<string, Item> | undefined;
};

/** Whether `c` is a whole condition (a value picked where its operator takes one). */
export const conditionComplete = (c: FieldCondition): boolean => readFieldCondition(c) !== null;

// The options a value is picked from, for a kind that picks from a list: id and name.
export function conditionOptions(
  type: ConditionType,
  field: string,
  kind: ConditionKind,
  choices: ConditionChoices,
): { id: string; name: string }[] {
  if (kind === 'status') return choices.statuses.map((s) => ({ id: s.status, name: s.name }));
  if (kind === 'priority') return PRIORITIES.map((p) => ({ id: p, name: PRIORITY_LABELS[p] }));
  if (kind === 'person') return choices.people.map((p) => ({ id: p.id, name: p.name }));
  if (kind === 'card') {
    const def = type.custom?.find((c) => c.id === field);
    // Another plan's cards are none of this plan's (item-types.md "Card fields across plans"): Is Empty only.
    if (def?.linkPlan) return [];
    const types = def ? new Set(linkTypesOf(def)) : null;
    const out: { id: string; name: string }[] = [];
    for (const it of choices.cards?.values() ?? []) {
      if (types && types.size && !types.has(it.type)) continue;
      const title = it.fields['title'];
      out.push({ id: it.id, name: typeof title === 'string' && title ? title : 'Untitled' });
      if (out.length >= 200) break;
    }
    return out;
  }
  const options = type.custom?.find((c) => c.id === field)?.options ?? [];
  return options.map((o) => ({ id: o, name: o }));
}

// A new condition's value for `op` on a field: the first option where one is picked, nothing where it is typed.
function startValue(
  kind: ConditionKind,
  op: FieldConditionOp,
  options: readonly { id: string }[],
): FieldCondition['value'] {
  if (!conditionTakesValue(op)) return undefined;
  if (op === 'any_of') return [];
  if (op === 'eq' || op === 'ne' || op === 'gt' || op === 'lt') return 0;
  if (op === 'is' || op === 'is_not' || (op === 'includes' && kind === 'person'))
    return options[0]?.id ?? '';
  return '';
}

/** A first condition on `type`: its first testable field, that kind's first operator. Null when none can be tested. */
export function firstCondition(
  type: ConditionType,
  choices: ConditionChoices,
): FieldCondition | null {
  const first = conditionFieldsOf(type)[0];
  if (!first) return null;
  const op = CONDITION_OPS[first.kind][0]!;
  const value = startValue(
    first.kind,
    op,
    conditionOptions(type, first.field, first.kind, choices),
  );
  return { field: first.field, op, ...(value !== undefined ? { value } : {}) };
}

const ROW = 'flex min-w-0 flex-wrap items-center gap-1.5';
const CONTROL = 'min-w-[7rem] flex-1 sm:flex-none';

export function FieldConditionRow({
  type,
  value,
  onChange,
  onRemove,
  label,
  choices,
  readOnly,
}: {
  type: ConditionType;
  value: FieldCondition;
  onChange: (next: FieldCondition) => void;
  onRemove?: (() => void) | undefined;
  // What the row is, for a screen reader ("Show POC when", "Rule 1 for Review").
  label: string;
  choices: ConditionChoices;
  readOnly?: boolean | undefined;
}) {
  const id = useId();
  const fields = conditionFieldsOf(type);
  const kind = conditionKindOf(type, value.field);
  const gone = !kind;
  const ops = kind ? CONDITION_OPS[kind] : [];
  const options = kind ? conditionOptions(type, value.field, kind, choices) : [];
  const complete = !gone && ops.includes(value.op) && conditionComplete(value);
  const hintId = `${id}-hint`;

  const pickField = (field: string) => {
    const k = conditionKindOf(type, field);
    if (!k) return;
    const op = CONDITION_OPS[k][0]!;
    const v = startValue(k, op, conditionOptions(type, field, k, choices));
    onChange({ field, op, ...(v !== undefined ? { value: v } : {}) });
  };
  const pickOp = (op: FieldConditionOp) => {
    if (!kind) return;
    // A value the new operator reads the same way stays (is to is not); else it starts again.
    const sameShape =
      conditionTakesValue(op) &&
      conditionTakesValue(value.op) &&
      (op === 'any_of') === (value.op === 'any_of') &&
      typeof startValue(kind, op, options) === typeof value.value;
    const v = sameShape ? value.value : startValue(kind, op, options);
    onChange({ field: value.field, op, ...(v !== undefined ? { value: v } : {}) });
  };
  const setValue = (v: FieldCondition['value']) =>
    onChange({ field: value.field, op: value.op, ...(v !== undefined ? { value: v } : {}) });

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1">
      <div className={ROW}>
        <Select
          aria-label="Field"
          className={CONTROL}
          selectClassName="w-full text-[13px]"
          value={value.field}
          disabled={readOnly}
          onChange={(e) => pickField(e.target.value)}
        >
          {gone ? (
            <option value={value.field} disabled>
              A removed field
            </option>
          ) : null}
          {fields.map((f) => (
            <option key={f.field} value={f.field}>
              {f.label}
            </option>
          ))}
        </Select>
        {gone ? null : (
          <Select
            aria-label="Test"
            className={CONTROL}
            selectClassName="w-full text-[13px]"
            value={value.op}
            disabled={readOnly}
            onChange={(e) => pickOp(e.target.value as FieldConditionOp)}
          >
            {ops.map((op) => (
              <option key={op} value={op}>
                {CONDITION_OP_WORDS[op]}
              </option>
            ))}
          </Select>
        )}
        {gone || !conditionTakesValue(value.op) ? null : (
          <ConditionValue
            kind={kind}
            op={value.op}
            value={value.value}
            options={options}
            invalid={!complete}
            hintId={complete ? undefined : hintId}
            readOnly={readOnly}
            onChange={setValue}
          />
        )}
        {onRemove && !readOnly ? (
          <button
            type="button"
            aria-label={`Remove ${label}`}
            className={`${ICON_BUTTON} cursor-pointer`}
            onClick={onRemove}
          >
            <CloseIcon size={10} />
          </button>
        ) : null}
      </div>
      {gone ? (
        <p role="note" className="text-[12px] text-amber-700 dark:text-amber-300">
          Its field was removed from this type, so this condition is ignored. Pick another field or
          remove it.
        </p>
      ) : !complete ? (
        <p id={hintId} className="text-[12px] text-amber-700 dark:text-amber-300">
          {value.op === 'any_of' ? 'Pick at least one.' : 'Add a value to finish it.'}
        </p>
      ) : null}
    </div>
  );
}

// The value part: a list to pick from, chips to tick (any of), or a number, a day or text to type.
function ConditionValue({
  kind,
  op,
  value,
  options,
  invalid,
  hintId,
  readOnly,
  onChange,
}: {
  kind: ConditionKind;
  op: FieldConditionOp;
  value: FieldCondition['value'];
  options: readonly { id: string; name: string }[];
  invalid: boolean;
  hintId: string | undefined;
  readOnly: boolean | undefined;
  onChange: (v: FieldCondition['value']) => void;
}) {
  if (op === 'any_of') {
    const picked = Array.isArray(value) ? (value as readonly string[]) : [];
    return (
      <div
        role="group"
        aria-label="Values"
        aria-describedby={hintId}
        className="flex min-w-0 basis-full flex-wrap gap-1"
      >
        {options.map((o) => {
          const on = picked.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              disabled={readOnly || (!on && picked.length >= CONDITION_ANY_OF_MAX)}
              onClick={() => onChange(on ? picked.filter((x) => x !== o.id) : [...picked, o.id])}
              className={`max-w-[12rem] cursor-pointer truncate rounded-full border px-2.5 py-1 text-[12px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:cursor-not-allowed disabled:opacity-50 ${
                on
                  ? 'border-brand-500 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-100'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <span className="text-optical-line">{o.name}</span>
            </button>
          );
        })}
      </div>
    );
  }
  const picks = op === 'is' || op === 'is_not' || (op === 'includes' && kind !== 'labels');
  if (picks)
    return (
      <Select
        aria-label="Value"
        aria-invalid={invalid || undefined}
        aria-describedby={hintId}
        className={CONTROL}
        selectClassName="w-full text-[13px]"
        value={typeof value === 'string' ? value : ''}
        disabled={readOnly}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="" disabled>
          {kind === 'person' ? 'Pick a person' : kind === 'card' ? 'Pick a card' : 'Pick one'}
        </option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </Select>
    );
  if (op === 'eq' || op === 'ne' || op === 'gt' || op === 'lt')
    return (
      <TextInput
        compact
        type="number"
        aria-label="Value"
        className="w-24"
        invalid={invalid}
        hintId={hintId}
        readOnly={readOnly}
        value={typeof value === 'number' ? String(value) : ''}
        onChange={(e) => {
          const n = e.target.value === '' ? undefined : Number(e.target.value);
          onChange(n !== undefined && Number.isFinite(n) ? n : undefined);
        }}
      />
    );
  if (op === 'before' || op === 'after')
    return (
      <DateInput
        compact
        aria-label="Day"
        className="w-40"
        invalid={invalid}
        hintId={hintId}
        readOnly={readOnly}
        value={typeof value === 'string' && value ? value : undefined}
        onCommit={(day) => onChange(day ?? '')}
      />
    );
  return (
    <TextInput
      compact
      aria-label={kind === 'labels' ? 'Label' : 'Text'}
      className={`${CONTROL} sm:w-40`}
      invalid={invalid}
      hintId={hintId}
      readOnly={readOnly}
      maxLength={CONDITION_TEXT_MAX}
      placeholder={kind === 'labels' ? 'A label' : 'Some text'}
      value={typeof value === 'string' ? value : ''}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
