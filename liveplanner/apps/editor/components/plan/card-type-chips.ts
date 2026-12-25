// A board's card type chips (docs/specs/026-plan/plan-board.md "Card type chips"): who sees them and where, and the
// cell a chip's click opens its title box in. Pure, so the role and place rules are tested without a board.
import {
  typeIn,
  type BoardProjection,
  type ItemTypeDef,
  type PlanBoardSetup,
} from '@liveplanner/items';
import { newCardStatus } from './new-card-status';

// Above this many types the chips drop their names and keep their little cards (the tooltip names each).
export const CHIP_NAMES_MAX = 3;
// The placeholder a carried chip opens: a Minimal card's height.
export const CHIP_GHOST_HEIGHT_PX = 56;
// What a carried chip's placeholder is keyed by: no card on any board has this id.
export const CHIP_DRAG_ID = 'card-type-chip';

// Whether the board's header shows its chips: someone who may add cards (an Editor or a Participant), in Plan mode,
// on a wider screen than a phone, on a set-up board that takes new cards and some types, outside a Dashboard slot.
export function chipsShown(input: {
  interactive: boolean;
  canEditCards: boolean;
  phone: boolean;
  simplified: boolean;
  setup: Pick<PlanBoardSetup, 'archive' | 'columns'>;
  types: readonly unknown[];
}): boolean {
  const { interactive, canEditCards, phone, simplified, setup, types } = input;
  return (
    interactive &&
    canEditCards &&
    !phone &&
    !simplified &&
    !setup.archive &&
    setup.columns.length > 0 &&
    types.length > 0
  );
}

// The cell a chip's click opens its title box in (plan-board.md "Card type chips", "Add a card"): the column of the
// type's starting status when the board has one, else the board's first column, in the first row (the type's own on a
// board with rows by Type). Null on a board with no columns.
export function chipEntryCell(
  projection: BoardProjection,
  types: readonly ItemTypeDef[],
  typeId: string,
  statusNames: ReadonlyMap<string, string>,
): { status: string; laneKey: string } | null {
  const starting = newCardStatus(typeIn(types, typeId), statusNames);
  const col = projection.columns.find((c) => c.column.status === starting) ?? projection.columns[0];
  if (!col) return null;
  const lane =
    projection.lanes.find((l) => l.field === 'type' && l.value === typeId) ?? projection.lanes[0];
  return { status: col.column.status, laneKey: lane?.key ?? '' };
}
