// Automations: a Set Field step checked against the plan's card types when a rule is saved (docs/specs/026-plan/
// automations.md "Actions"; blueprint automations.md "Files"). A Checkbox field (Flagged and Archived too) is set to
// Yes or No, or from a value filled in or another field: any other text, a number, a day or a list is refused,
// naming the field and the step, as readRuleBody refuses a part. A Create Card's fields are checked against its card
// type too (automations.md "Create Card's Description and fields"), and a Send Email to a card's field goes to an
// Email field (automations.md "An Email field of the card"). The api reads the plan's types only for a rule that holds
// a Set Field, a Create Card that sets fields or a Send Email to a field. Pure.

import type { ItemTypeDef } from '../item-types';
import { typeFieldLabel } from '../built-in-field-labels';
import type { AutomationAction, AutomationRuleBody, AutomationStep } from './types';
import { checkboxOf, fieldKind } from './set-value';
import { CREATE_FIELD_KIND_WORDS, CREATE_FIELD_KINDS, isCreateFieldKind } from './create-fields';

type SetField = Extract<AutomationAction, { kind: 'set_field' }>;

// Each Set Field in the rule, with its path as a refusal names it ("steps.2.then.0").
function setFieldsOf(steps: readonly AutomationStep[]): { a: SetField; path: string }[] {
  const out: { a: SetField; path: string }[] = [];
  const add = (a: AutomationStep, path: string) => {
    if (a.kind === 'set_field') out.push({ a, path });
  };
  steps.forEach((s, i) => {
    if (s.kind === 'if') {
      s.then.forEach((a, j) => add(a, `steps.${i}.then.${j}`));
      s.else.forEach((a, j) => add(a, `steps.${i}.else.${j}`));
    } else if (s.kind === 'for') s.then.forEach((a, j) => add(a, `steps.${i}.then.${j}`));
    else add(s, `steps.${i}`);
  });
  return out;
}

// Each Create Card that sets fields, with its path (Create Card is a top-level step only).
const createsWithFields = (steps: readonly AutomationStep[]) =>
  steps.flatMap((s, i) =>
    s.kind === 'create_card' && s.fields?.length ? [{ a: s, path: `steps.${i}` }] : [],
  );

// Each Send Email to a card's field, with its path, anywhere in the rule.
function emailFieldsOf(steps: readonly AutomationStep[]): { field: string; path: string }[] {
  const out: { field: string; path: string }[] = [];
  const add = (a: AutomationStep, path: string) => {
    if (a.kind === 'email' && 'field' in a.to)
      out.push({ field: a.to.field, path: `${path}.to.field` });
  };
  steps.forEach((s, i) => {
    if (s.kind === 'if') {
      s.then.forEach((a, j) => add(a, `steps.${i}.then.${j}`));
      s.else.forEach((a, j) => add(a, `steps.${i}.else.${j}`));
    } else if (s.kind === 'for') s.then.forEach((a, j) => add(a, `steps.${i}.then.${j}`));
    else add(s, `steps.${i}`);
  });
  return out;
}

/** Whether the rule holds a Set Field anywhere, a Create Card that sets fields or a Send Email to a card's field (so
 *  its save reads the plan's types). */
export const ruleSetsFields = (rule: AutomationRuleBody): boolean =>
  setFieldsOf(rule.steps).length > 0 ||
  createsWithFields(rule.steps).length > 0 ||
  emailFieldsOf(rule.steps).length > 0;

/** The first Send Email to a card's field that names a field of the plan that is no Email field, as a refusal; null
 *  when each is one. A field the plan lacks is attention's, not a refusal. */
export function emailFieldRefusal(
  rule: AutomationRuleBody,
  types: readonly Pick<ItemTypeDef, 'custom'>[],
): { path: string; message: string } | null {
  for (const { field, path } of emailFieldsOf(rule.steps)) {
    const def = types.flatMap((t) => t.custom ?? []).find((f) => f.id === field);
    if (def && def.kind !== 'email')
      return {
        path,
        message: `${def.label} is not an Email field: Send Email goes to an Email field`,
      };
  }
  return null;
}

const KINDS_SAID = CREATE_FIELD_KINDS.map((k) => CREATE_FIELD_KIND_WORDS[k]);
const SETS = `Create Card sets ${KINDS_SAID.slice(0, -1).join(', ')} and ${KINDS_SAID.at(-1)} fields`;

/** The first field a Create Card sets that its card type can never take (another type's field, or a kind it never
 *  sets), as a refusal; null when every one can. A type or field the plan lacks is attention's, not a refusal. */
export function createFieldRefusal(
  rule: AutomationRuleBody,
  types: readonly Pick<ItemTypeDef, 'id' | 'label' | 'fields' | 'custom'>[],
): { path: string; message: string } | null {
  for (const { a, path } of createsWithFields(rule.steps)) {
    const type = types.find((t) => t.id === a.type);
    if (!type) continue;
    for (const [i, set] of (a.fields ?? []).entries()) {
      const def = type.custom?.find((f) => f.id === set.field);
      const at = `${path}.fields.${i}.field`;
      if (!def || !type.fields.includes(def.id)) {
        const other = types.flatMap((t) => t.custom ?? []).find((f) => f.id === set.field);
        if (other) return { path: at, message: `A ${type.label} card has no ${other.label}` };
        continue;
      }
      if (!isCreateFieldKind(def.kind))
        return {
          path: at,
          message: `${def.label} is a ${CREATE_FIELD_KIND_WORDS[def.kind] ?? def.kind} field: ${SETS}`,
        };
    }
  }
  return null;
}

/** The first Set Field whose value its field can never hold, as a refusal; null when every one can. */
export function setFieldRefusal(
  rule: AutomationRuleBody,
  types: readonly Pick<ItemTypeDef, 'id' | 'label' | 'fields' | 'custom'>[],
): { path: string; message: string } | null {
  for (const { a, path } of setFieldsOf(rule.steps)) {
    const def = types.flatMap((t) => t.custom ?? []).find((f) => f.id === a.field);
    if (fieldKind(a.field, def) !== 'checkbox' || 'from' in a.value) continue;
    const text = 'text' in a.value ? a.value.text : null;
    if (text !== null && (text.includes('{{') || checkboxOf(text) !== undefined)) continue;
    return {
      path: `${path}.value`,
      message: `${def?.label ?? typeFieldLabel(undefined, a.field)} is a Checkbox: set it to Yes or No`,
    };
  }
  return createFieldRefusal(rule, types) ?? emailFieldRefusal(rule, types);
}
