// A plan's card briefs (docs/specs/026-plan/item-types.md "Card fields across plans"; blueprint item-types.md
// "Cross-plan Card fields"): all a link in another plan shows of a card. By id (a link's cards, a write's check), or
// by a search (the picker, an agent naming a card by ref or title). Never a card's description, other fields,
// comments or people. The caller's access is checked before this is reached (routes/card-briefs-route.ts), or the
// caller is this api itself (the write check's RPC).
import {
  CARD_BRIEFS_SEARCH_MAX,
  type CardBrief,
  type CardBriefType,
  type CardBriefsResponse,
} from '@liveplanner/api-schema';
import {
  cardRefKey,
  cardRefOrKey,
  isArchived,
  isTrashed,
  itemStatus,
  itemTitle,
  typeIn,
  typesOf,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { listItems, readItems } from '../db';
import type { PlanEnv } from '../types';
import { readCardPlaces, type CardPlaces } from './card-places';
import { readPlanOutline } from './plan-content';

function briefOf(item: Item, types: readonly ItemTypeDef[], places: CardPlaces): CardBrief {
  const status = itemStatus(item);
  return {
    id: item.id,
    key: item.key,
    ref: cardRefOrKey(item, types),
    title: itemTitle(item),
    type: item.type,
    column: cutText(places.columnOf(status), 120),
    done: places.isDone(status),
    ...(isArchived(item) ? { archived: true as const } : {}),
    ...(isTrashed(item) ? { trashed: true as const } : {}),
  };
}

function typeBrief(t: ItemTypeDef): CardBriefType {
  return { id: t.id, label: t.label, glyph: t.glyph, color: t.color };
}

async function answer(
  env: PlanEnv,
  planId: string,
  cards: readonly Item[],
  missing: string[],
  alsoTypes: readonly string[] = [],
): Promise<CardBriefsResponse> {
  const [head, places] = await Promise.all([
    readPlanOutline(env, planId),
    readCardPlaces(env, planId),
  ]);
  const types = typesOf(head.itemTypes);
  const typeIds = [...new Set([...alsoTypes, ...cards.map((c) => c.type)])];
  return {
    plan: { id: planId, name: head.meta?.name ?? '' },
    // Named by the card's own type id, even one the catalogue lost (it reads as the fallback type).
    types: typeIds.map((id) => ({ ...typeBrief(typeIn(types, id)), id })),
    cards: cards.map((c) => briefOf(c, types, places)),
    missing,
  };
}

/** The briefs of `ids` (each once, in the order asked), and the ids that are no card here. */
export async function cardBriefsById(
  env: PlanEnv,
  planId: string,
  ids: readonly string[],
): Promise<CardBriefsResponse> {
  const unique = [...new Set(ids)];
  const found = await readItems(env, planId, unique);
  const byId = new Map(found.map((i) => [i.id, i]));
  const cards = unique.map((id) => byId.get(id)).filter((i): i is Item => !!i);
  const missing = unique.filter((id) => !byId.has(id));
  return answer(env, planId, cards, missing);
}

// Whether a card matches a search as people type it: its number (`1908`, `#1908`), its ref (`WI-1908`) or its title,
// ignoring case. Plain string work, never a regex over what was typed.
export function briefMatches(item: Item, types: readonly ItemTypeDef[], q: string): boolean {
  const query = q.trim().toLowerCase();
  if (!query) return true;
  const key = cardRefKey(query);
  if (key !== null && item.key === key) return true;
  if (cardRefOrKey(item, types).toLowerCase().startsWith(query)) return true;
  return itemTitle(item).toLowerCase().includes(query);
}

/** Live cards (never archived or in the Trash) matching `q`, of `typeIds` when any, newest change first, at most
 *  CARD_BRIEFS_SEARCH_MAX. */
export async function searchCardBriefs(
  env: PlanEnv,
  planId: string,
  q: string,
  typeIds: readonly string[],
): Promise<CardBriefsResponse> {
  const [items, head] = await Promise.all([listItems(env, planId), readPlanOutline(env, planId)]);
  const types = typesOf(head.itemTypes);
  const wanted = new Set(typeIds);
  const cards = items
    .filter(
      (i) =>
        !isTrashed(i) &&
        !isArchived(i) &&
        (wanted.size === 0 || wanted.has(i.type)) &&
        briefMatches(i, types, q),
    )
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, CARD_BRIEFS_SEARCH_MAX);
  return answer(env, planId, cards, [], typeIds);
}
