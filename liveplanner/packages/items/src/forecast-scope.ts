// What a forecast covers (docs/specs/026-plan/forecast.md "What it forecasts"; blueprint forecast.md F1): a board's open
// cards, the open cards its filter shows, or a card's open children; and the card types they hold, whose finishes
// are the forecast's throughput. Pure, one pass over the plan's cards.

import type { Item } from './item';
import { itemStatus } from './item';
import type { ItemTypeDef } from './item-types';
import {
  boardAddTypes,
  cardsMatchingFilters,
  isArchived,
  isTrashed,
  quickFilterMatches,
  type PlanBoardSetup,
  type QuickFilter,
} from './board';
import { finishedStatuses } from './done-columns';
import { childIndexFor, childrenOf, donePhase } from './calculated-fields';
import type { StatusPhase } from './plan-views';
import type { ForecastScopeKind } from './forecast';

export type ForecastBoard = { elementId: string; setup: PlanBoardSetup };

export type ForecastScope = {
  // The open cards in scope.
  open: number;
  // Every card the scope holds, done or not.
  total: number;
  // The card types those cards are of: only their finishes count (DEFAULTS D186).
  types: ReadonlySet<string>;
  // The scope names a board or card that is no longer there.
  missing: 'board' | 'project' | null;
};

const NONE: ForecastScope = { open: 0, total: 0, types: new Set(), missing: null };

// A board's cards as it holds them (projectBoard's rule): not in the Trash, not archived, of the types it shows, in
// one of its columns. All Cards and Archive boards are never offered, so they hold none here.
function boardCards(
  setup: PlanBoardSetup,
  items: ReadonlyMap<string, Item>,
  types: readonly ItemTypeDef[],
): Item[] {
  if (setup.allCards || setup.archive) return [];
  const statuses = new Set(setup.columns.map((c) => c.status));
  const shown = setup.addTypes ? new Set(boardAddTypes(setup, types).map((t) => t.id)) : null;
  const out: Item[] = [];
  for (const it of items.values()) {
    if (isTrashed(it) || isArchived(it)) continue;
    if (shown && !shown.has(it.type)) continue;
    const status = itemStatus(it);
    if (status !== undefined && statuses.has(status)) out.push(it);
  }
  return out;
}

function scopeOf(cards: readonly Item[], isOpen: (it: Item) => boolean): ForecastScope {
  const kinds = new Set<string>();
  let open = 0;
  for (const it of cards) {
    kinds.add(it.type);
    if (isOpen(it)) open++;
  }
  return { open, total: cards.length, types: kinds, missing: null };
}

// The scope's cards: for `board`, the board's open cards (in a column that is not a done column); for `filter`, those
// the board's filter shows (`quick`, resolved for this viewer today); for `project`, the card's live children not in
// a Done phase status.
export function forecastScope(input: {
  scope: ForecastScopeKind;
  board?: string | undefined;
  project?: string | undefined;
  boards: readonly ForecastBoard[];
  items: ReadonlyMap<string, Item>;
  types: readonly ItemTypeDef[];
  phases: ReadonlyMap<string, StatusPhase>;
  quick?: QuickFilter | undefined;
  statusNames?: ReadonlyMap<string, string>;
}): ForecastScope {
  const { scope, items, types } = input;
  if (scope === 'project') {
    const card = input.project ? items.get(input.project) : undefined;
    if (!card || isTrashed(card)) return { ...NONE, missing: 'project' };
    const children = childrenOf(card, childIndexFor(items, types)).filter(
      (c) => !isTrashed(c) && !isArchived(c),
    );
    return scopeOf(children, (c) => input.phases.get(itemStatus(c) ?? '') !== 'done');
  }
  const board = input.boards.find((b) => b.elementId === input.board);
  if (!board) return { ...NONE, missing: 'board' };
  const done = new Set(finishedStatuses(board.setup));
  let cards = boardCards(board.setup, items, types);
  if (scope === 'filter' && input.quick) {
    const quick = input.quick;
    const chipped = quick.filters?.length
      ? new Set(
          cardsMatchingFilters(
            cards,
            quick.filters,
            items,
            types,
            input.statusNames,
            donePhase(input.phases),
          ).map((c) => c.id),
        )
      : null;
    cards = cards.filter(
      (c) => (!chipped || chipped.has(c.id)) && quickFilterMatches(quick, c, types),
    );
  }
  return scopeOf(cards, (c) => !done.has(itemStatus(c) ?? ''));
}

// The boards a forecast can cover: every Plan board but All Cards and Archive boards, in the order given.
export function forecastBoards(boards: readonly ForecastBoard[]): ForecastBoard[] {
  return boards.filter((b) => !b.setup.allCards && !b.setup.archive);
}

// The cards whose children a forecast can cover: every live card with a live child, Project cards first, then by
// number.
export function forecastProjects(
  items: ReadonlyMap<string, Item>,
  types: readonly ItemTypeDef[],
): Item[] {
  const index = childIndexFor(items, types);
  const out: Item[] = [];
  for (const parentId of index.keys()) {
    const card = items.get(parentId);
    if (!card || isTrashed(card) || isArchived(card)) continue;
    if (childrenOf(card, index).some((c) => !isTrashed(c) && !isArchived(c))) out.push(card);
  }
  return out.sort(
    (a, b) => Number(b.type === 'project') - Number(a.type === 'project') || a.key - b.key,
  );
}
