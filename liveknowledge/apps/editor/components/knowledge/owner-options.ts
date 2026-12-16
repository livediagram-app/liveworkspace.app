// The people a page's owner may be picked from (docs/specs/030-knowledgebase/verification.md "Names"): the people the
// editor offers, and an owner outside them still shown as chosen, by the name the page's health read brought, else
// "Someone Else". Page Details' Owner row and Page Health's Set an Owner offer the same list.
import type { KnowledgePerson } from './usePageKnowledge';

export function ownerOptionsOf(
  people: readonly KnowledgePerson[],
  owner: string | undefined,
  ownerName: string | undefined,
): readonly KnowledgePerson[] {
  return owner && !people.some((p) => p.id === owner)
    ? [...people, { id: owner, name: ownerName ?? 'Someone Else' }]
    : people;
}
