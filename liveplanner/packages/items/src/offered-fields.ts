// A card only holds values in the fields its type has (docs/specs/026-plan/plan-agents.md "Naming things as people do",
// plan-ai.md "A field goes on the card type first", Work Tracker 1616): the built-in fields a write names that its
// card's type doesn't offer, a built-in field by the name a person or an agent gives it, and what a refusal says. Pure.
import { BUILT_IN_FIELD_NAMES } from './built-in-field-labels';
import type { ItemFieldId, ItemTypeDef } from './item-types';
import { statusKey } from './status-names';
import { BUILT_IN_FIELD_IDS, isBuiltInFieldId } from './type-catalogue';
import { REQUIRED_TYPE_FIELDS } from './type-required-fields';

// Title and Status are every card's: never "not offered".
const EVERY_CARDS = new Set<string>(REQUIRED_TYPE_FIELDS);

/** The built-in fields among `fields`' keys that `type` doesn't offer, in the order given; a key whose value is empty
 *  (null, undefined or "") writes nothing there, so it is never one. */
export function builtInsNotOffered(
  fields: Readonly<Record<string, unknown>>,
  type: Pick<ItemTypeDef, 'fields'>,
): ItemFieldId[] {
  return Object.keys(fields).filter(
    (k): k is ItemFieldId =>
      isBuiltInFieldId(k) &&
      !EVERY_CARDS.has(k) &&
      !type.fields.includes(k) &&
      fields[k] !== null &&
      fields[k] !== undefined &&
      fields[k] !== '',
  );
}

// Each built-in field a type can offer, by its id and its own name as the type editor shows it, compared as names are.
const BY_NAME: ReadonlyMap<string, ItemFieldId> = new Map(
  BUILT_IN_FIELD_IDS.filter((id) => !EVERY_CARDS.has(id)).flatMap((id) => [
    [statusKey(id), id] as const,
    [statusKey(BUILT_IN_FIELD_NAMES[id]), id] as const,
  ]),
);

/** The built-in field `name` names, by its id or its own name ("Priority", "due", "Due Date", "Colour"), else null.
 *  Never another name the interface reads as one ("Owner" may be a custom field of its own). */
export function builtInFieldNamed(name: string): ItemFieldId | null {
  return BY_NAME.get(statusKey(name)) ?? null;
}

/** "Task cards have no Priority" (or "no Priority or Due Date"). */
export function notOfferedWords(
  type: Pick<ItemTypeDef, 'label'>,
  ids: readonly ItemFieldId[],
): string {
  const names = ids.map((id) => BUILT_IN_FIELD_NAMES[id]);
  const list =
    names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}` : names[0];
  return `${type.label} cards have no ${list}`;
}
