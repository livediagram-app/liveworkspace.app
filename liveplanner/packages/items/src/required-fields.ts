// Required custom fields (docs/specs/026-plan/item-types.md "Required fields"): which fields a type requires, and
// whether a card's fields leave one empty. One check for every door: the api, the offline store, the editor's New
// {Type} dialog, Import CSV, forms' publish check and the agent verbs.
import type { ItemFields, ItemFieldValue } from './item';
import type { CustomFieldDef, CustomFieldKind, ItemTypeDef } from './item-types';
import { isTimeSpent } from './duration-fields';
import { isNewerField } from './newer-fields';
import { hiddenTabFields } from './field-conditions';

// A type as the checks read it: its tabs, when given, leave out a field on a tab the card hides (Show When,
// docs/specs/026-plan/card-conditions.md "Hidden tabs keep their values").
type RequiredScope = Pick<ItemTypeDef, 'fields' | 'custom'> & Partial<Pick<ItemTypeDef, 'tabs'>>;

// Every kind but a Checkbox, which reads unticked as empty, so a required one could never be left unticked, a
// Calculated field, which nobody fills in (item-types.md "Calculated fields"), and an Image, which is added once the
// card exists (item-types.md "Image fields").
// A Comments or Votes field holds threads and votes, never typed in (item-types.md "Comments and Votes fields").
export const canBeRequired = (kind: CustomFieldKind): boolean =>
  kind !== 'checkbox' &&
  kind !== 'calculated' &&
  kind !== 'image' &&
  kind !== 'comments' &&
  kind !== 'votes';

// The required custom fields `type` still offers, in its order: one taken off the type is not enforced, nor is a
// newer field (newer-fields.ts), which nothing here can fill in.
export function requiredCustomFieldsOf(
  type: Pick<ItemTypeDef, 'fields' | 'custom'>,
): CustomFieldDef[] {
  return (type.custom ?? []).filter(
    (f) =>
      f.required === true &&
      canBeRequired(f.kind) &&
      !isTimeSpent(f) &&
      !isNewerField(f) &&
      type.fields.includes(f.id),
  );
}

// No value: absent, null, a text that trims empty, or an empty list (a Multiple Choice with nothing picked).
export function isEmptyFieldValue(v: ItemFieldValue | undefined): boolean {
  if (v === undefined || v === null) return true;
  if (typeof v === 'string') return v.trim() === '';
  return Array.isArray(v) && v.length === 0;
}

// The required fields `fields` leaves empty, in the type's order.
export function missingRequiredFields(
  type: RequiredScope,
  fields: Readonly<ItemFields>,
): CustomFieldDef[] {
  const hidden = hiddenTabFields(type, fields);
  return requiredCustomFieldsOf(type).filter(
    (f) => !hidden.has(f.id) && isEmptyFieldValue(fields[f.id]),
  );
}

// The first required field `before` has a value for and `after` leaves empty: emptying a value is refused, while a
// card that was already empty (made before the field was required) is left alone.
export function requiredCleared(
  type: RequiredScope,
  before: Readonly<ItemFields>,
  after: Readonly<ItemFields>,
): CustomFieldDef | undefined {
  const hidden = hiddenTabFields(type, after);
  return requiredCustomFieldsOf(type).find(
    (f) => !hidden.has(f.id) && !isEmptyFieldValue(before[f.id]) && isEmptyFieldValue(after[f.id]),
  );
}

// The required field that setting `key` to `value` would empty, when the card has a value there now: the card panel
// asks before it saves, so it can name the field.
export function requiredFieldEmptied(
  type: Pick<ItemTypeDef, 'fields' | 'custom'>,
  fields: Readonly<ItemFields>,
  key: string,
  value: ItemFieldValue | undefined,
): CustomFieldDef | undefined {
  if (!isEmptyFieldValue(value) || isEmptyFieldValue(fields[key])) return undefined;
  return requiredCustomFieldsOf(type).find((f) => f.id === key);
}

// "Bug cards need Severity", "... Severity and Area", "... Severity, Area and Owner".
export function requiredFieldsMessage(
  type: Pick<ItemTypeDef, 'label'>,
  missing: readonly Pick<CustomFieldDef, 'label'>[],
): string {
  const names = missing.map((f) => f.label);
  const list =
    names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return `${type.label} cards need ${list}`;
}
