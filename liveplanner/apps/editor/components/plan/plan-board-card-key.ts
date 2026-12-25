// A key on a Plan board's card (PlanBoardView.tsx): what the board's keyboard (plan-board-keys.ts) makes of it, done
// against the board as drawn (docs/specs/026-plan/plan-board.md "Keyboard").
import type { Dispatch, RefObject, SetStateAction } from 'react';
import { cardRefIn } from './card-ref';
import {
  boardSortFieldOf,
  type BoardProjection,
  type Item,
  type PlanBoardSetup,
} from '@liveplanner/items';
import { track } from '@/lib/telemetry';
import { moveStatusRefusal } from '@/hooks/plan/status-refusal';
import type { useBoardSelection } from '@/hooks/plan/useBoardSelection';
import { focusPlanCard } from '@/hooks/plan/useCardRunReveal';
import { planBoardKey } from './plan-board-keys';
import { groupColumnMoves } from './board-selection';
import { cardHeld, cardHeldText, freeCards, heldStayed } from './card-held';
import { withDoneFrom } from './plan-board-moves';
import type { PlanContextValue } from './PlanContext';
import type { EntryCell } from './plan-board-view-values';

// What a card's key reads of its board, this render's.
interface BoardCardKeyContext {
  plan: PlanContextValue | undefined;
  setup: PlanBoardSetup | null;
  projection: BoardProjection | null;
  items: ReadonlyMap<string, Item>;
  shutColumns: ReadonlySet<string>;
  canEdit: boolean;
  canEditCards: boolean;
  simplified: boolean;
  selection: ReturnType<typeof useBoardSelection>;
  columnName: (s: string) => string;
  focusNextRef: RefObject<string | null>;
  boardRef: RefObject<HTMLDivElement | null>;
  setAdding: Dispatch<SetStateAction<EntryCell | null>>;
}

// The row (or Rows section) an element on the board sits in, as its cell names it (`data-plan-lane`).
export const laneKeyOf = (el: Element): string | undefined =>
  el.closest<HTMLElement>('[data-plan-lane]')?.dataset.planLane;

export function boardCardKey(
  ctx: BoardCardKeyContext,
  item: Item,
  e: React.KeyboardEvent<HTMLElement>,
): void {
  const {
    plan,
    setup,
    projection,
    items,
    shutColumns,
    canEdit,
    canEditCards,
    simplified,
    selection,
    columnName,
    focusNextRef,
    boardRef,
    setAdding,
  } = ctx;
  if (!plan || !setup || !projection) return;
  // A sorted board's first field, named when Shift+Up/Down cannot reorder.
  const first = setup.sortBy?.[0]?.field;
  const sortedBy = first ? (boardSortFieldOf(first, plan.types)?.label ?? first) : undefined;
  // Arrows pass over a collapsed column, whose cards are not drawn; Shift+Arrows still move a card into one.
  const drawn =
    shutColumns.size && !e.shiftKey
      ? {
          ...projection,
          columns: projection.columns.map((c) =>
            shutColumns.has(c.column.id)
              ? { ...c, lanes: c.lanes.map((l) => ({ ...l, items: [] })) }
              : c,
          ),
        }
      : projection;
  // The row it is focused in: a card holding several values is drawn in several.
  const laneKey = laneKeyOf(e.currentTarget);
  const action = planBoardKey(
    drawn,
    item.id,
    e.key,
    e.shiftKey,
    canEditCards,
    sortedBy,
    {
      canSelect: canEditCards && !simplified,
      grouped: selection.ids.has(item.id) && selection.ids.size > 1,
      canRetire: canEdit,
    },
    plan.types,
    laneKey,
  );
  if (!action) return;
  e.preventDefault();
  e.stopPropagation();
  if (action.kind === 'select') selection.toggle(item.id);
  else if (action.kind === 'moveGroup') {
    // Each selected card one column on from its own, as one write; a card whose type leaves that column out stays.
    const free = freeCards(plan, selection.ordered);
    const moves = groupColumnMoves(projection, free, action.step, (id, move) => {
      const it = items.get(id);
      return !it || !!moveStatusRefusal(plan.types, it, move, columnName);
    }).map((m) => ({ ...m, move: withDoneFrom(setup, items.get(m.id), m.move) }));
    if (moves.length === 0) plan.announce('The selected cards can’t move that way');
    else {
      focusNextRef.current = item.id;
      plan.moveItems?.(moves);
      track('Plan', 'Moved', 'Cards');
      plan.announce(
        `${moves.length === 1 ? '1 card' : `${moves.length} cards`} moved${heldStayed(selection.ordered.length - free.length)}`,
      );
    }
  } else if (action.kind === 'trashGroup') {
    const free = freeCards(plan, selection.ordered);
    const held = heldStayed(selection.ordered.length - free.length);
    const went = plan.trashItems(free);
    if (went || held)
      plan.announce(`${went === 1 ? '1 card' : `${went} cards`} moved to the Trash${held}`);
    selection.clear();
  } else if (action.kind === 'focus') {
    focusPlanCard(boardRef.current, action.itemId, undefined, laneKey);
  } else if (action.kind === 'open') plan.openItem(item.id);
  else if ((action.kind === 'trash' || action.kind === 'move') && cardHeld(plan, item.id)) {
    plan.announce(`${cardRefIn(plan.types)(item)} stays: ${cardHeldText(plan, item.id)}`);
  } else if (action.kind === 'trash') {
    // Focus goes on to a neighbour rather than falling to the page with the card.
    focusNextRef.current = action.focusAfter;
    plan.trashItem(item.id);
    plan.announce(`${cardRefIn(plan.types)(item)} moved to the Trash`);
  } else if (action.kind === 'add') setAdding({ status: action.status, laneKey: action.laneKey });
  else if (action.kind === 'refuse') plan.announce(action.announce);
  else {
    // A column whose status the card's type leaves out (docs/specs/026-plan/item-types.md "An item type").
    const refused = moveStatusRefusal(plan.types, item, action.move, columnName);
    if (refused) {
      plan.announce(refused);
      return;
    }
    focusNextRef.current = item.id;
    plan.moveItem(item.id, withDoneFrom(setup, item, action.move));
    plan.announce(action.announce);
  }
}
