'use client';

// A Plan board's cards on the move (docs/specs/026-plan/plan-board.md "Moving cards"): the drag that
// picks its own cards up, the drop that files a card in one of its cells, and the board as a target
// for cards dragged over from another board (plan-board-targets.ts). An Editor's card dropped on the canvas
// leaves a Plan card there.
import { useEffect, useRef, useState } from 'react';
import type { ShapeElement } from '@liveplanner/project';
import {
  ARCHIVED_FIELD,
  ITEM_TYPES,
  boardAddTypes,
  boardShowsType,
  donePhase,
  isArchived,
  typeIn,
  type BoardProjection,
  type Item,
  type PlanBoardSetup,
  newItemId,
} from '@liveplanner/items';
import type { PlanContextValue } from '@/components/plan/PlanContext';
import {
  KEEP_STATUS,
  boardMoveFor,
  canvasDropWrite,
  groupDropMoves,
  landingStatus,
  laneMove,
  newCardStatus,
  slotNeighbour,
  sortedSlot,
} from '@/components/plan/plan-board-moves';
import { cardsStayedMessage, moveStatusRefusal } from './status-refusal';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { registerPlanBoardTarget, sameIncoming, type PlanIncoming } from './plan-board-targets';

import { track } from '@/lib/telemetry';
import { usePlanCardDrag, type PlanDropSlot } from './usePlanCardDrag';

const NONE_CARRIED: ReadonlySet<string> = new Set();

// "A, B and C".
function listOf(names: readonly string[]): string {
  return names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

// Where a slot is, as an announcement names it: its column, or a Rows field section's name
// (docs/specs/026-plan/board-layouts.md "Moving rows").
function slotName(setup: PlanBoardSetup, projection: BoardProjection, slot: PlanDropSlot): string {
  if (slot.status === KEEP_STATUS)
    return projection.lanes.find((l) => l.key === slot.laneKey)?.label ?? 'the section';
  return setup.columns.find((c) => c.status === slot.status)?.name ?? slot.status;
}

export function usePlanBoardDrop(opts: {
  element: ShapeElement;
  boardRef: React.RefObject<HTMLElement | null>;
  plan: PlanContextValue | undefined;
  setup: PlanBoardSetup | null;
  projection: BoardProjection | null;
  items: ReadonlyMap<string, Item>;
  interactive: boolean;
  // The board's structure (its widgets).
  canEdit: boolean;
  // Moving and dropping cards (docs/specs/013-workspace/share-roles.md): an Editor's and a Participant's.
  // Absent: as canEdit.
  canEditCards?: boolean;
  // The board stands on a canvas with room around it: not filling its tab, maximised or in a Dashboard slot, where a
  // Plan card left outside it would be drawn nowhere.
  onCanvas?: boolean;
  // A tap on a card (a press that never became a drag); absent, it opens the card.
  onOpen?: (id: string) => void;
}) {
  const { element, boardRef, plan, setup, projection, items, interactive, canEdit } = opts;
  const canEditCards = opts.canEditCards ?? canEdit;
  // A card dragged here from another board, and the slot it would land in.
  const [incoming, setIncoming] = useState<PlanIncoming | null>(null);
  // The gap last asked for: a hover drawing the same one is dropped before it reaches React, so a card held
  // over a slot does not re-render the board on every pointermove (a same-value setState can still render once).
  const lastIncoming = useRef<PlanIncoming | null>(null);

  const drop = (itemId: string, slot: PlanDropSlot, fromLane?: string) => {
    if (!plan || !setup || !projection) return;
    const item = items.get(itemId);
    // An Archive board (docs/specs/026-plan/items.md "Archive"): a card dropped on it is archived, its
    // status kept for when it comes back; its own cards stay in their order.
    if (setup.archive) {
      if (!item || isArchived(item)) return;
      void plan.patchItem(itemId, { set: { archived: true } });
      plan.announce('Card archived');
      track('Plan', 'Moved', 'Archive');
      return;
    }
    const lands = boardMoveFor(setup, projection, item, itemId, slot, fromLane);
    if (!lands) return;
    // Off an Archive board onto another: it comes back, in the move itself (one write, one undo step).
    const restored = !!item && isArchived(item);
    const move = restored ? { ...lands, clear: [...(lands.clear ?? []), ARCHIVED_FIELD] } : lands;
    plan.moveItem(itemId, move);
    if (restored) track('Plan', 'Restored', 'Card');
    plan.announce(`Moved to ${slotName(setup, projection, slot)}`);
  };

  // A group of selected cards let go in one of this board's cells (docs/specs/026-plan/plan-board.md "Several cards at
  // once"): one write landing them together, in order; the cards the cell's status refuses stay, announced once.
  const dropGroup = (ids: readonly string[], slot: PlanDropSlot, fromLane?: string) => {
    if (!plan || !setup || !projection) return;
    // A card of a type this board does not show stays where it is (a group dropped from another board).
    const shown = ids.filter((id) => {
      const it = items.get(id);
      return !!it && boardShowsType(setup, it.type, plan.types);
    });
    if (setup.archive) {
      const patches = shown
        .filter((id) => !isArchived(items.get(id)!))
        .map((id) => ({ id, patch: { set: { [ARCHIVED_FIELD]: true } } }));
      if (patches.length === 0) return;
      plan.patchItems?.(patches);
      plan.announce(`${patches.length === 1 ? 'Card' : `${patches.length} cards`} archived`);
      track('Plan', 'Moved', 'Archive');
      return;
    }
    const columnName = (s: string) =>
      s === KEEP_STATUS
        ? slotName(setup, projection, slot)
        : (setup.columns.find((c) => c.status === s)?.name ?? plan.statusNames.get(s) ?? s);
    const { moves, stayed } = groupDropMoves(
      setup,
      projection,
      items,
      shown,
      slot,
      (item, move) => moveStatusRefusal(plan.types, item, move, columnName) !== null,
      fromLane,
    );
    if (moves.length) {
      plan.moveItems?.(moves);
      track('Plan', 'Moved', 'Cards');
      plan.announce(
        `${moves.length === 1 ? 'Card' : `${moves.length} cards`} moved to ${columnName(slot.status)}`,
      );
    }
    if (stayed) plan.announce(cardsStayedMessage(stayed, columnName(slot.status)));
  };

  const drag = usePlanCardDrag({
    boardRef,
    boardId: element.id,
    enabled: interactive && canEditCards,
    onClick: (id) => (opts.onOpen ? opts.onOpen(id) : plan?.openItem(id)),
    onDrop: drop,
    onDropOutside: (id, clientX, clientY) => {
      const rect = boardRef.current?.getBoundingClientRect();
      if (!rect || !plan?.canEdit || !opts.onCanvas) return;
      const scale = element.width / rect.width;
      plan.placeCardOut(
        id,
        element.x + (clientX - rect.left) * scale,
        element.y + (clientY - rect.top) * scale,
      );
      plan.announce('Card placed on the canvas');
    },
    onRefused: (message) => plan?.announce(message),
    onTrash: (id) => {
      if (!plan?.canEdit) return;
      plan.trashItem(id);
      plan.announce('Card moved to the Trash');
    },
    onDragging: (id) => plan?.setDragging(id),
    item: (id) => items.get(id),
    onDropGroup: dropGroup,
    onTrashGroup: (ids) => {
      if (!plan?.canEdit) return;
      const went = plan.trashItems(ids);
      if (went) plan.announce(`${went === 1 ? 'Card' : `${went} cards`} moved to the Trash`);
    },
  });

  // The handlers read this render's board; the registration lasts as long as the board's element.
  const target = useLatest({
    // A card it would hide (a type it does not show) is refused, as a palette card of that type is.
    accepts: (itemId: string) => {
      const item = items.get(itemId);
      return !!setup && !!item && canEditCards && boardShowsType(setup, item.type, plan?.types);
    },
    refusal: () => {
      if (setup?.archive) return 'An Archive board takes cards moved to it';
      if (setup?.addTypes && plan) {
        const names = boardAddTypes(setup, plan.types).map((t) => t.label);
        return names.length
          ? `This board shows ${listOf(names)} cards`
          : 'This board shows no cards';
      }
      return 'This board can’t be changed';
    },
    drop,
    dropGroup,
    // An Archive board takes cards moved to it, never a new one; any other board takes the types it shows
    // (docs/specs/026-plan/plan-board.md "Card types a board shows").
    acceptsType: (type: string) =>
      !!setup && canEditCards && !setup.archive && boardShowsType(setup, type, plan?.types),
    // A palette card: a new item of the type at the slot, its row's field set, opened at once to be named
    // (docs/specs/026-plan/plan-mode.md "The palette").
    addCard: (type: string, slot: PlanDropSlot) => {
      if (!plan || !setup || !projection) return;
      const def = typeIn(plan.types, type);
      const lane = projection.lanes.find((l) => l.key === slot.laneKey);
      const set = projection.swimlanes ? laneMove(lane) : {};
      const id = newItemId();
      const status = newCardStatus(setup, slot.status, lane);
      void plan.addItem({
        id,
        type: def.id,
        fields: { title: def.newTitle, ...(set.set ?? {}) },
        status,
        after: null,
        before: slotNeighbour(projection, slot, status, NONE_CARRIED),
        // Closed untouched, it goes again (plan-board.md "A card just made opens at once").
        draft: true,
      });
      plan.openNewItem(id);
      plan.announce(`${def.label} added to ${slotName(setup, projection, slot)}`);
    },
    canvasDrop: (itemId: string, slot: PlanDropSlot) => {
      const item = items.get(itemId);
      return setup && projection && item ? canvasDropWrite(setup, projection, item, slot) : null;
    },
    // A sorted board puts the card where its sort does, so the placeholder shows where it lands.
    place: (itemId: string, slot: PlanDropSlot) =>
      setup && projection
        ? sortedSlot(
            setup,
            projection,
            items.get(itemId),
            slot,
            plan?.types ?? ITEM_TYPES,
            items,
            plan?.statusPhases ? donePhase(plan.statusPhases) : undefined,
          )
        : slot,
    // The card's own status is never refused (it may be reordered there or change lanes); a swimlane by type
    // checks the lane's type, the one the card would have.
    refuseAt: (item: Pick<Item, 'type' | 'fields'>, slot: PlanDropSlot) => {
      if (!plan || !setup || !projection || setup.archive) return null;
      const lane = projection.lanes.find((l) => l.key === slot.laneKey);
      const laneType = projection.swimlanes ? laneMove(lane, item).type : undefined;
      // An All Cards board's row that is not a status's keeps the card's own status (landingStatus).
      const status = landingStatus(setup, slot.status, lane, item);
      return moveStatusRefusal(
        plan.types,
        item,
        { status, ...(laneType ? { type: laneType } : {}) },
        (s) => setup.columns.find((c) => c.status === s)?.name ?? plan.statusNames.get(s) ?? s,
      );
    },
  });
  useEffect(
    () =>
      registerPlanBoardTarget(element.id, {
        accepts: (id) => target.current.accepts(id),
        refusal: () => target.current.refusal(),
        drop: (id, slot) => target.current.drop(id, slot),
        dropMany: (ids, slot) => target.current.dropGroup(ids, slot),
        hover: (next) => {
          if (sameIncoming(lastIncoming.current, next)) return;
          lastIncoming.current = next;
          setIncoming(next);
        },
        acceptsType: (type) => target.current.acceptsType(type),
        addCard: (type, slot) => target.current.addCard(type, slot),
        refuseAt: (type, slot) => target.current.refuseAt(type, slot),
        place: (id, slot) => target.current.place(id, slot),
        canvasDrop: (id, slot) => target.current.canvasDrop(id, slot),
      }),
    [element.id, target],
  );

  return { drag, incoming, drop, dropGroup };
}
