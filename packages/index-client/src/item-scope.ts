// An item's scope, and the one rule for whether two items share it (liveworkspace/docs/specs/004-index/
// one-explorer-contracts.md "A shared tab stays in one scope"): the same team, or both personal items of the same
// owner. A shared tab's holders keep to it (@liveworkspace/index-app tab-link.ts, tab-shares.ts), and so does a
// liveplanner Card field linking to another plan (liveplanner/docs/specs/026-plan/item-types.md "The same space"),
// in the browser and on the server alike.
//
// A person's own space is named by no team or by `my_<owner>` until every account is converted (liveworkspace/docs/specs/
// 003-accounts/own-space.md): the same space either way, so items named both ways at once never part.

import { myWorkId } from '@liveworkspace/api-schema/my-work';

// An item's scope: its team, else its owner. A null owner is one not known (a grant signed before grants named it).
export type ItemScope = { team: string | null; owner: string | null };

const spaceOf = ({ team, owner }: ItemScope): string | null =>
  team ?? (owner === null ? null : myWorkId(owner));

// Two items in the same scope: the same team, or both personal and the same known owner. Unknown is never the same.
export function sameItemScope(
  a: ItemScope | null | undefined,
  b: ItemScope | null | undefined,
): boolean {
  if (!a || !b) return false;
  const space = spaceOf(a);
  return space !== null && space === spaceOf(b);
}

// An index item's scope (`Item`, a list row carrying the same two fields). An empty owner is not known.
export function itemScopeOf(item: { teamId?: string | null; ownerId?: string | null }): ItemScope {
  return { team: item.teamId ?? null, owner: item.ownerId || null };
}
