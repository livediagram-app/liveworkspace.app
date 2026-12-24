// What list_items and `item ls` narrow a listing by (docs/specs/026-plan/plan-agents.md "list_items"): card types and
// columns by name or id, resolved as change_items resolves them. plan-listing.ts re-exports it.
import {
  itemStatus,
  resolveStatus,
  resolveType,
  statusKey,
  TRASH_STATUS,
  type Item,
} from '@liveplanner/items';
import type { PlanState } from './plan-state';

// What list_items and `item ls` narrow by, as given: card types and columns, each one or several, by name or id.
interface ListingFilter {
  type?: string | readonly string[] | undefined;
  status?: string | readonly string[] | undefined;
}

// The same narrowing resolved to ids, by the names change_items takes (resolveType, resolveStatus), so a filter
// reads a column or type exactly as a write does. A card in any of them is kept.
export interface ResolvedListingFilter {
  types?: string[];
  statuses?: string[];
}

const namesOf = (given: string | readonly string[] | undefined): string[] =>
  (typeof given === 'string' ? [given] : (given ?? [])).filter((n) => n);

type ListingFilterRefusal = { ok: false; code: string; message: string };

// Resolves a listing's filter, or refuses a name the project does not have with the names it does. Trashed cards
// are listed too, so "Trash" (the Trash's own status) is a column a filter may name.
export function resolveListingFilter(
  state: PlanState,
  filter: ListingFilter,
): ({ ok: true } & ResolvedListingFilter) | ListingFilterRefusal {
  const out: ResolvedListingFilter = {};
  for (const name of namesOf(filter.type)) {
    const t = resolveType(name, state.plan.types);
    if (!t.ok) return { ok: false, code: t.code, message: t.message };
    (out.types ??= []).push(t.type.id);
  }
  for (const name of namesOf(filter.status)) {
    if (name === TRASH_STATUS || statusKey(name) === statusKey('Trash')) {
      (out.statuses ??= []).push(TRASH_STATUS);
      continue;
    }
    if (state.plan.statuses.length === 0)
      return {
        ok: false,
        code: 'status_unknown',
        message: `No column "${name}": the plan has no board yet, so no card is in a column.`,
      };
    const s = resolveStatus(name, state.plan.statuses);
    if (!s.ok) return { ok: false, code: s.code, message: s.message };
    (out.statuses ??= []).push(s.status);
  }
  return { ok: true, ...out };
}

// Whether a card is of one of a resolved filter's card types and in one of its columns.
export const passesListingFilter = (filter: ResolvedListingFilter, i: Item): boolean =>
  (!filter.types || filter.types.includes(i.type)) &&
  (!filter.statuses || filter.statuses.includes(itemStatus(i) ?? ''));
