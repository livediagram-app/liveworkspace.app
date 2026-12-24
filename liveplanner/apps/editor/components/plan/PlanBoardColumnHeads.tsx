'use client';

// A Plan board's column heads (PlanBoardView.tsx): a slot board's, a collapsed column's strip, or the column's own
// head with its settings, reorder and card moves (docs/specs/026-plan/plan-board.md "What the board shows").
import { itemStatus, isTrashed, type PlanBoardSetup, type PlanColumn } from '@liveplanner/items';
import { track } from '@/lib/telemetry';
import {
  cardsMovingRefused,
  columnCardMoves,
  cardsStayedMessage,
} from '@/hooks/plan/status-refusal';
import { PlanColumnHeader } from './PlanColumnHeader';
import { trackSetup } from './track-board-setup';
import { restoreColumn } from './board-setup-edits';
import { CollapsedColumnHead } from './CollapsedColumn';
import { COLUMN_REORDERED } from './useColumnReorder';
import { SlotColumnHeader } from './SlotColumnHeader';
import { AddCardButton } from './AddCardButton';
import { CardPhotoButton } from '@/components/card-photo/CardPhotoButton';
import type { PlanBoardViewValues } from './plan-board-view-values';

export function planBoardColumnHeads(v: PlanBoardViewValues) {
  const {
    projection,
    simplified,
    palette,
    frameColumn,
    addInHead,
    mayAdd,
    adding,
    lanes,
    startAdding,
    shutColumns,
    toneOf,
    toggleColumn,
    canCollapse,
    setup,
    setUpHere,
    reorder,
  } = v;
  return projection.columns.map((col, position) =>
    simplified ? (
      <SlotColumnHeader
        key={col.column.id}
        col={col}
        palette={palette}
        onFrame={frameColumn ?? undefined}
        add={
          addInHead && mayAdd ? (
            <>
              {/* Add from Photo beside the +, always shown, so a narrow column still offers it (design point 5B). */}
              {v.photo ? (
                <CardPhotoButton
                  compact
                  palette={palette}
                  aiOn={v.photo.aiOn}
                  blocked={v.photo.blocked}
                  label={`Add a card to ${col.column.name} from a photo`}
                  onOpen={(p) => {
                    const lane = lanes[0];
                    const cellCards =
                      col.lanes.find((l) => l.laneKey === (lane?.key ?? ''))?.items ?? [];
                    v.photo?.open(col.column.status, lane, cellCards, p);
                  }}
                />
              ) : null}
              <AddCardButton
                compact
                palette={palette}
                label={`Add a card to ${col.column.name}`}
                open={adding?.status === col.column.status && adding.laneKey === lanes[0]?.key}
                // The title box opens at the foot of the column's cell (PlanBoardGrid).
                onStart={() =>
                  startAdding({ status: col.column.status, laneKey: lanes[0]?.key ?? '' })
                }
              />
            </>
          ) : null
        }
      />
    ) : shutColumns.has(col.column.id) ? (
      <CollapsedColumnHead
        key={`${col.column.id}-strip`}
        column={col.column}
        palette={toneOf(col.column.id).palette}
        bar={toneOf(col.column.id).bar}
        onExpand={() => toggleColumn(col.column.id)}
      />
    ) : (
      <PlanColumnHeader
        key={col.column.id}
        onCollapse={canCollapse ? () => toggleColumn(col.column.id) : undefined}
        col={col}
        setup={setup}
        palette={toneOf(col.column.id).palette}
        bar={toneOf(col.column.id).bar}
        canEdit={setUpHere}
        reorder={reorder.reorderFor(col.column.id, position)}
        onFrame={frameColumn ?? undefined}
        {...columnSettingsHandlers(v, col.column.id)}
      />
    ),
  );
}

// What a column's settings write with (PlanColumnPopover): Columns' heads and a Rows board's column settings
// (board-layouts.md "Column settings in Rows") share them.
export function columnSettingsHandlers(v: PlanBoardViewValues, columnId: string) {
  const { plan, element, items, reorder, columnName } = v;
  return {
    onChange: (next: PlanBoardSetup, part: string) => {
      if (part === COLUMN_REORDERED) return reorder.reordered(next, columnId);
      plan?.updateBoard(element.id, next);
      trackSetup(part);
    },
    onMoveCards: (from: string, to: string) => {
      if (!plan) return;
      const moving = [...items.values()].filter((it) => itemStatus(it) === from);
      const stay = cardsMovingRefused(moving, plan.types, to);
      // One write, one undo step and one room op for the whole column, never one per card.
      const moves = columnCardMoves(moving, stay, to);
      if (plan.moveItems && moves.length) {
        plan.moveItems(moves);
        track('Plan', 'Moved', 'Board');
      } else for (const m of moves) plan.moveItem(m.id, m.move);
      // One announcement for the cards whose type leaves the status out, never one each.
      if (stay.size) plan.announce(cardsStayedMessage(stay.size, columnName(to)));
    },
    onRestoreColumn: plan?.editBoard
      ? (column: PlanColumn, at: number) =>
          plan.editBoard?.(element.id, (now) => restoreColumn(now, column, at))
      : undefined,
    onDeleteStatus: (status: string) => plan?.removeStatusColumns(status, element.id),
    onTrashCards: (status: string) => {
      if (!plan) return;
      // Every card in the state, whatever board shows it (the column's removal moves them all).
      const went = plan.trashItems(
        [...plan.items.values()]
          .filter((it) => itemStatus(it) === status && !isTrashed(it))
          .map((it) => it.id),
      );
      if (went) plan.announce(`${went === 1 ? 'Card' : `${went} cards`} moved to the Trash`);
    },
  };
}
