// Built-in answer targets (docs/specs/030-forms/forms.md "Mapping: where an answer goes", blueprint §5): the card's own
// fields a question's answer may be kept in, beside its custom ones. Each is read as a stand-in custom field of the
// kind that holds its value, so fieldTakes, effectiveTarget, fieldChoices and responseCard treat it as any other, and
// an answer for Priority lands in the card's Priority, never in a second field of that name (Work Tracker 1889).
import {
  PRIORITIES,
  PRIORITY_LABELS,
  typeFieldLabel,
  type CustomFieldDef,
  type CustomFieldKind,
  type ItemTypeDef,
} from '@liveplanner/items';

// The built-ins a respondent can fill, by id, and the kind each is read as. Status (the destination's column),
// Assignee (the plan's people are not public), Estimate, Colour, Attachments, Votes and Comments are left out.
export const BUILT_IN_TARGET_KINDS: Readonly<Record<string, CustomFieldKind>> = {
  priority: 'choice',
  start: 'date',
  due: 'date',
  labels: 'labels',
  checklist: 'checklist',
};

// Priority's options, as a question offers them: Urgent, High, Medium, Low.
export const PRIORITY_OPTIONS: readonly string[] = PRIORITIES.map((p) => PRIORITY_LABELS[p]);

export const isBuiltInTargetId = (id: string): boolean =>
  Object.prototype.hasOwnProperty.call(BUILT_IN_TARGET_KINDS, id);

// The stand-in for the built-in `id` of `type`, named as the type names it; undefined when it is no built-in target
// or the type does not have it.
export function builtInTargetField(type: ItemTypeDef, id: string): CustomFieldDef | undefined {
  if (!isBuiltInTargetId(id) || !type.fields.includes(id)) return undefined;
  const field: CustomFieldDef = {
    id,
    label: typeFieldLabel(type, id),
    kind: BUILT_IN_TARGET_KINDS[id]!,
  };
  return id === 'priority' ? { ...field, options: PRIORITY_OPTIONS } : field;
}

// The field `id` of `type` an answer may go to: a built-in's stand-in, else its custom field; only while the type
// shows it.
export function targetFieldOf(
  type: ItemTypeDef | undefined,
  id: string,
): CustomFieldDef | undefined {
  if (!type || !type.fields.includes(id)) return undefined;
  return builtInTargetField(type, id) ?? type.custom?.find((f) => f.id === id);
}

// Every field of `type` an answer may go to, in the type's field order.
export function targetFieldsOf(type: ItemTypeDef | undefined): CustomFieldDef[] {
  if (!type) return [];
  return type.fields.flatMap((id) => {
    const f = targetFieldOf(type, id);
    return f ? [f] : [];
  });
}

// What a Priority pick keeps on the card: its level's id ("high" for "High", case aside), as the card's own Priority
// holds it.
export function priorityOfPick(pick: string): string {
  const lower = pick.trim().toLowerCase();
  return PRIORITIES.find((p) => PRIORITY_LABELS[p].toLowerCase() === lower) ?? lower;
}

// Every name a field of `type` goes by, its built-ins' (as the type names them) and its custom fields': what a new
// field's name must not repeat.
export function fieldLabelsOf(type: ItemTypeDef | undefined): string[] {
  if (!type) return [];
  const custom = type.custom ?? [];
  return [
    ...type.fields
      .filter((id) => !custom.some((f) => f.id === id))
      .map((id) => typeFieldLabel(type, id)),
    ...custom.map((f) => f.label),
  ];
}

// The built-in target of `type` named `name` (case aside) that takes a question `takes` accepts; undefined when none.
export function builtInTargetNamed(
  type: ItemTypeDef | undefined,
  name: string,
  takes: (field: CustomFieldDef) => boolean,
): CustomFieldDef | undefined {
  const want = name.trim().toLowerCase();
  if (!type || !want) return undefined;
  return targetFieldsOf(type).find(
    (f) => isBuiltInTargetId(f.id) && f.label.trim().toLowerCase() === want && takes(f),
  );
}
