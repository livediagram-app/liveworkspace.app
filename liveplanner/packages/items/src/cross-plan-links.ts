// Card fields across plans (docs/specs/026-plan/item-types.md "Card fields across plans"): a Card field whose
// `linkPlan` names another plan links to that plan's cards. Nothing about that plan is stored here but the card ids,
// so every reader reads the other plan's cards through its own access (the card briefs door). Same-plan readers
// leave such a field out through linkTypesOf (item-types.ts); this module is what reads it as cross-plan. Pure.
import type { Item } from './item';
import { storedLinkTypesOf, type CustomFieldDef, type ItemTypeDef } from './item-types';
import { linkedCardIds } from './several-values';

// What a reader with no access to the other plan sees, whatever the reason (no access, in the Trash, gone), so the
// link never says whether the plan exists.
export const CROSS_PLAN_UNREADABLE = "A card in a plan you can't open";

// Why a field can't be pointed at a plan in another space (spec "The same space"): the api's 403
// `link_plan_other_space` says it, and agents are told it.
export const LINK_PLAN_OTHER_SPACE =
  "That plan is in another space. A field can link only to plans in this plan's space.";

// The refusals (spec "Calculations stay within one plan", "Automations stay within one plan").
export const crossPlanCalcRefusal = (label: string): string =>
  `Calculations read this plan's cards only: ${label} links to cards in another plan.`;
export const crossPlanRuleRefusal = (label: string): string =>
  `Rules change this plan's cards only: ${label} links to cards in another plan.`;

export interface CrossPlanTarget {
  plan: string;
  // The other plan's card type ids the field links to.
  types: readonly string[];
}

// A Card field's other plan and its types there; null for a field linking to this plan (or no Card field).
export function crossPlanOf(
  field: Pick<CustomFieldDef, 'kind' | 'linkPlan' | 'linkType' | 'linkTypes'> | undefined,
): CrossPlanTarget | null {
  if (!field || field.kind !== 'card' || !field.linkPlan) return null;
  return { plan: field.linkPlan, types: storedLinkTypesOf(field) };
}

export const isCrossPlanField = (
  field: Pick<CustomFieldDef, 'kind' | 'linkPlan'> | undefined,
): boolean => !!field && field.kind === 'card' && !!field.linkPlan;

// The cross-plan Card fields a type offers, in its field order (a field taken off the type links nowhere).
export function crossPlanFieldsOf(type: Pick<ItemTypeDef, 'fields' | 'custom'>): CustomFieldDef[] {
  const out: CustomFieldDef[] = [];
  for (const id of type.fields) {
    const f = type.custom?.find((c) => c.id === id);
    if (f && isCrossPlanField(f)) out.push(f);
  }
  return out;
}

export const hasCrossPlanFields = (types: readonly ItemTypeDef[]): boolean =>
  types.some((t) => crossPlanFieldsOf(t).length > 0);

// One link a card holds into another plan: what the back-link sync records.
export interface CrossPlanLink {
  field: string;
  plan: string;
  id: string;
}

// Every link a card holds into other plans, each (field, id) once, in field then list order.
export function crossPlanLinksOf(
  item: Pick<Item, 'fields'>,
  type: Pick<ItemTypeDef, 'fields' | 'custom'>,
): CrossPlanLink[] {
  const out: CrossPlanLink[] = [];
  for (const f of crossPlanFieldsOf(type))
    for (const id of linkedCardIds(item, f))
      if (!out.some((l) => l.field === f.id && l.id === id))
        out.push({ field: f.id, plan: f.linkPlan!, id });
  return out;
}

// Every cross-plan id a set of cards holds, by plan: what the briefs cache and agents read. Trashed cards included
// (their panel still shows their links).
export function crossPlanIdsOf(
  items: Iterable<Pick<Item, 'type' | 'fields'>>,
  typeOf: (typeId: string) => Pick<ItemTypeDef, 'fields' | 'custom'>,
): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const fieldsOf = new Map<string, CustomFieldDef[]>();
  for (const it of items) {
    let fields = fieldsOf.get(it.type);
    if (!fields) {
      fields = crossPlanFieldsOf(typeOf(it.type));
      fieldsOf.set(it.type, fields);
    }
    for (const f of fields)
      for (const id of linkedCardIds(it, f)) {
        const set = out.get(f.linkPlan!) ?? new Set<string>();
        set.add(id);
        out.set(f.linkPlan!, set);
      }
  }
  return out;
}

// The ids a write adds to a card's cross-plan fields, by field: what the api checks (spec "Writes"). A create (no
// `before`) adds every id it gives. Removing a link is never checked.
export interface CrossPlanAdded {
  field: CustomFieldDef;
  ids: string[];
}

export function crossPlanAdded(
  type: Pick<ItemTypeDef, 'fields' | 'custom'>,
  before: Pick<Item, 'fields'> | undefined,
  next: Pick<Item, 'fields'>,
): CrossPlanAdded[] {
  const out: CrossPlanAdded[] = [];
  for (const f of crossPlanFieldsOf(type)) {
    const had = new Set(before ? linkedCardIds(before, f) : []);
    const ids = linkedCardIds(next, f).filter((id) => !had.has(id));
    if (ids.length) out.push({ field: f, ids });
  }
  return out;
}
