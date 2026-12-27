// What a card dropped on a Plan board does (docs/specs/026-plan/plan-board.md "Moving cards"), as
// pure functions of the board: the move a drop makes (its column, its place, and its row's field when
// the board has rows).
import {
  ARCHIVED_FIELD,
  boardIsDone,
  boardSortComparator,
  doneFromChange,
  groupMoves,
  isArchived,
  laneDropPatch,
  type ItemMoveOf,
  type BoardProjection,
  type IsDoneStatus,
  type ItemTypeDef,
  type Item,
  type ItemMove,
  type LaneHead,
  type PlanBoardSetup,
} from '@liveplanner/items';
import type { PlanDropSlot } from '@/hooks/plan/usePlanCardDrag';

// A Rows section by a field (docs/specs/026-plan/board-layouts.md "Moving rows") holds every column's cards, so its
// drop target names no column (`data-plan-status=""`): a card dropped there keeps its own status, and a card new to
// the board (a new card, one from another board) takes the board's first column's.
export const KEEP_STATUS = '';

// The status a card dropped in a Rows field section keeps: its own while one of the board's columns, else the first.
function keptStatus(setup: PlanBoardSetup, item: Pick<Item, 'fields'> | undefined): string {
  const own = item?.fields['status'];
  return typeof own === 'string' && setup.columns.some((c) => c.status === own)
    ? own
    : (setup.columns[0]?.status ?? '');
}

// Two parts of one move, the second's set and clear added to the first's.
function joined(
  a: Pick<ItemMove, 'set' | 'clear' | 'type'>,
  b: Pick<ItemMove, 'set' | 'clear'>,
): Pick<ItemMove, 'set' | 'clear' | 'type'> {
  const set = a.set || b.set ? { ...a.set, ...b.set } : undefined;
  const clear = a.clear || b.clear ? [...(a.clear ?? []), ...(b.clear ?? [])] : undefined;
  return { ...a, ...(set ? { set } : {}), ...(clear ? { clear } : {}) };
}

// The fields a row stands for, set on a card dropped into it.
// The status a card in a cell has (docs/specs/026-plan/plan-board.md "All Cards"): its column's, or on an
// All Cards board, its status row's.
export function cellStatus(
  setup: PlanBoardSetup,
  columnStatus: string,
  lane: LaneHead | undefined,
): string {
  return setup.allCards && lane?.field === 'status' && typeof lane.value === 'string'
    ? lane.value
    : columnStatus;
}

// The status a new card made in a cell starts with (a cell's Add Card, a palette card): the cell's, but none ('') on
// an All Cards board in a row that is not a status's, never the one column's own (landingStatus).
export function newCardStatus(
  setup: PlanBoardSetup,
  columnStatus: string,
  lane: LaneHead | undefined,
): string {
  return landingStatus(setup, columnStatus, lane, undefined) ?? '';
}

// The status a card dropped in a cell lands with: the cell's (cellStatus), except on an All Cards board in a row that
// is not a status's (No status, or a row of another field), which leaves the card's own status as it is, or none for a
// card that has none. The one column's own status names no state, so it is never written to a card.
export function landingStatus(
  setup: PlanBoardSetup,
  columnStatus: string,
  lane: LaneHead | undefined,
  item: Pick<Item, 'fields'> | undefined,
): string | undefined {
  if (columnStatus === KEEP_STATUS && !setup.allCards) return keptStatus(setup, item);
  const status = cellStatus(setup, columnStatus, lane);
  if (!setup.allCards || status !== columnStatus) return status;
  const own = item?.fields['status'];
  return typeof own === 'string' ? own : undefined;
}

// What a drop into a row sets on the card (or on a new card, `item` absent): the shared rule in
// @liveplanner/items. A status row moves the card by its status, which the move itself carries. `from` is the row
// the card left, so a field holding several swaps that row's value for this one's (item-types.md "Holds Several").
export function laneMove(
  lane: LaneHead | undefined,
  item?: Pick<Item, 'fields'>,
  from?: LaneHead,
): Pick<ItemMove, 'set' | 'clear' | 'type'> {
  return laneDropPatch(lane, item, from);
}

// The row the board shows an item in, or undefined when the board does not show it: `prefer` when the item sits there
// (a card holding several values sits in several rows; the drag names the one it was picked up in), else the first.
function laneOfItem(
  projection: BoardProjection,
  itemId: string,
  prefer?: string,
): string | undefined {
  let first: string | undefined;
  for (const c of projection.columns)
    for (const l of c.lanes)
      if (l.items.some((i) => i.id === itemId)) {
        if (l.laneKey === prefer) return prefer;
        first ??= l.laneKey;
      }
  return first;
}

// The card after an item in its cell (in `laneKey`, when given), or null at the end (or when the board does not show
// it).
function nextInCell(projection: BoardProjection, itemId: string, laneKey?: string): string | null {
  for (const c of projection.columns)
    for (const l of c.lanes) {
      if (laneKey !== undefined && l.laneKey !== laneKey) continue;
      const i = l.items.findIndex((x) => x.id === itemId);
      if (i >= 0) return l.items[i + 1]?.id ?? null;
    }
  return null;
}

// The move a drop at `slot` makes, or null when the card would land where it already is. A card
// from another board is not on this one, so it always moves, and takes the row's field.
export function boardMoveFor(
  setup: PlanBoardSetup,
  projection: BoardProjection,
  item: Item | undefined,
  itemId: string,
  slot: PlanDropSlot,
  // The row the card was picked up in, when the drag knows it.
  fromLane?: string,
): ItemMove | null {
  const withLanes = projection.swimlanes;
  const lane = projection.lanes.find((l) => l.key === slot.laneKey);
  const currentLane = laneOfItem(projection, itemId, fromLane);
  const shown = currentLane !== undefined;
  // An All Cards board with no status row under the drop leaves the card's status as it is (landingStatus); a row of
  // another field still gives the card its value.
  const status = landingStatus(setup, slot.status, lane, item);
  const sameCell =
    shown && item?.fields['status'] === status && (!withLanes || currentLane === slot.laneKey);
  const before = slotNeighbour(projection, slot, status, new Set([itemId]));
  if (sameCell && before === nextInCell(projection, itemId, currentLane)) return null;
  // A sorted board is not reordered by hand: a card let go in its own cell stays where the sort puts it.
  if (sameCell && projection.sorted) return null;
  const lanePatch =
    withLanes && currentLane !== slot.laneKey
      ? laneMove(
          lane,
          item,
          projection.lanes.find((l) => l.key === currentLane),
        )
      : {};
  return {
    ...(status !== undefined ? { status } : {}),
    before,
    // Into a done column it remembers where it came from; out of one it forgets (board-layouts.md "The tick circle").
    ...joined(lanePatch, doneFromChange(setup, item, status)),
  };
}

// A move to `status` by hand other than a drag (a key, a menu, the selection's bar), keeping where a card that lands in a
// done column came from as a drag does (docs/specs/026-plan/items.md `doneFrom`), so unticking it puts it back.
export const withDoneFrom = (
  setup: PlanBoardSetup,
  item: Item | undefined,
  move: ItemMove,
): ItemMove => ({ ...move, ...joined(move, doneFromChange(setup, item, move.status)) });

// The card a drop at `slot` lands before, for a card landing in `status`: the slot's own neighbour, except in a Rows
// field section, whose rows are every column's one after another (board-layouts.md "Moving rows"), where it is the
// first row at or after the slot in the card's own column (none of `carried`), or null at that column's end.
export function slotNeighbour(
  projection: BoardProjection,
  slot: PlanDropSlot,
  status: string | undefined,
  carried: ReadonlySet<string>,
): string | null {
  if (!slot.beforeId || slot.status !== KEEP_STATUS) return slot.beforeId;
  let past = false;
  for (const c of projection.columns)
    for (const i of c.lanes.find((l) => l.laneKey === slot.laneKey)?.items ?? []) {
      past ||= i.id === slot.beforeId;
      if (past && c.column.status === status && !carried.has(i.id)) return i.id;
    }
  return null;
}

// What a canvas Plan card let go in a board's cell writes (docs/specs/026-plan/plan-board.md "Working on a board"): the
// same landing as a card dropped there from a board, at the end of the cell. An Archive board archives it, its status
// kept for Restore; any other board moves it by boardMoveFor (an All Cards board's one column never gives it its
// status), restoring an archived card in the same move.
export type CanvasDropWrite = { kind: 'archive' } | { kind: 'move'; move: ItemMove };

export function canvasDropWrite(
  setup: PlanBoardSetup,
  projection: BoardProjection,
  item: Item,
  slot: PlanDropSlot,
): CanvasDropWrite {
  if (setup.archive) return { kind: 'archive' };
  const at = { ...slot, beforeId: null };
  const lane = projection.lanes.find((l) => l.key === slot.laneKey);
  const status = landingStatus(setup, slot.status, lane, item);
  // Null: the card already ends that cell, so the move only names where it stays.
  const lands = boardMoveFor(setup, projection, item, item.id, at) ?? {
    ...(status !== undefined ? { status } : {}),
    before: null,
  };
  const move = isArchived(item)
    ? { ...lands, clear: [...(lands.clear ?? []), ARCHIVED_FIELD] }
    : lands;
  return { kind: 'move', move };
}

// On a sorted board, the slot where the sort puts `item` once it lands in `slot`'s cell (its status, and its row's
// field and type, applied first): before the first card of the cell it sorts ahead of, else at the end. A board in
// hand order, or a card it does not know, keeps the slot as given.
export function sortedSlot(
  setup: PlanBoardSetup,
  projection: BoardProjection,
  item: Item | undefined,
  slot: PlanDropSlot,
  types: readonly ItemTypeDef[],
  // The plan's cards and what counts as done there, as the board's own sort reads a calculated field (a Children
  // Done, a Rollup).
  items?: ReadonlyMap<string, Item>,
  isDone: IsDoneStatus = boardIsDone(setup),
): PlanDropSlot {
  if (!projection.sorted || !setup.sortBy || !item) return slot;
  const lane = projection.lanes.find((l) => l.key === slot.laneKey);
  const patch = projection.swimlanes ? laneMove(lane, item) : {};
  const status =
    landingStatus(setup, slot.status, lane, item) ?? cellStatus(setup, slot.status, lane);
  const fields: Item['fields'] = { ...item.fields, status, ...patch.set };
  for (const key of patch.clear ?? []) delete fields[key];
  const landed: Item = { ...item, type: patch.type ?? item.type, fields };
  // A Rows field section sorts the card among its own column's cards there.
  const column = slot.status === KEEP_STATUS ? status : slot.status;
  const cell =
    projection.columns
      .find((c) => c.column.status === column)
      ?.lanes.find((l) => l.laneKey === slot.laneKey)
      ?.items.filter((x) => x.id !== item.id) ?? [];
  const compare = boardSortComparator(setup.sortBy, types, items, isDone);
  return { ...slot, beforeId: cell.find((x) => compare(landed, x) < 0)?.id ?? null };
}

// A group of selected cards let go at `slot` (docs/specs/026-plan/plan-board.md "Several cards at once"): one chain of
// moves landing them together, in the order given, before the first card at or after the slot's neighbour that is not
// one of them (the end of the cell when there is none). Each card changing row takes the row's field; a card coming off
// an Archive board is restored in the same move. `refused` names the cards whose type leaves the cell's status out:
// they stay where they are.
export function groupDropMoves(
  setup: PlanBoardSetup,
  projection: BoardProjection,
  items: ReadonlyMap<string, Item>,
  ids: readonly string[],
  slot: PlanDropSlot,
  refused: (item: Item, move: ItemMove) => boolean,
  // The row the group was picked up in, when it is known: a card holding several values swaps that one.
  fromLane?: string,
): { moves: ItemMoveOf[]; stayed: number } {
  const lane = projection.lanes.find((l) => l.key === slot.laneKey);
  const status = cellStatus(setup, slot.status, lane);
  const group = new Set(ids);
  const cell =
    projection.columns
      .find((c) => c.column.status === slot.status)
      ?.lanes.find((l) => l.laneKey === slot.laneKey)?.items ?? [];
  const at = slot.beforeId ? cell.findIndex((i) => i.id === slot.beforeId) : -1;
  const before = at < 0 ? null : (cell.slice(at).find((i) => !group.has(i.id))?.id ?? null);
  const perCard = (id: string): Pick<ItemMove, 'set' | 'clear' | 'type'> => {
    const item = items.get(id);
    const from = laneOfItem(projection, id, fromLane);
    const lanePatch =
      projection.swimlanes && from !== slot.laneKey
        ? laneMove(
            lane,
            item,
            projection.lanes.find((l) => l.key === from),
          )
        : {};
    const lands = landingStatus(setup, slot.status, lane, item);
    const patch = joined(lanePatch, doneFromChange(setup, item, lands));
    if (!item || !isArchived(item)) return patch;
    return { ...patch, clear: [...(patch.clear ?? []), ARCHIVED_FIELD] };
  };
  const landing: string[] = [];
  let stayed = 0;
  // On an All Cards board a row that is not a status's leaves each card its own status (landingStatus), so the cards
  // may be in different states: each lands before the same card, in its own state, one after another in order.
  // A Rows field section (KEEP_STATUS) keeps each card's own column, each landing beside its own column's cards.
  const ownStatus = (setup.allCards && status === slot.status) || slot.status === KEEP_STATUS;
  for (const id of ids) {
    const item = items.get(id);
    if (!item) continue;
    const patch = perCard(id);
    const lands = ownStatus ? landingStatus(setup, slot.status, lane, item) : status;
    const move: ItemMove = {
      ...(lands !== undefined ? { status: lands } : {}),
      ...(patch.type ? { type: patch.type } : {}),
    };
    if (lands !== undefined && refused(item, move)) stayed += 1;
    else landing.push(id);
  }
  if (ownStatus) {
    const moves = landing.map((id) => {
      const lands = landingStatus(setup, slot.status, lane, items.get(id));
      const at =
        slot.status === KEEP_STATUS ? slotNeighbour(projection, slot, lands, group) : before;
      return {
        id,
        move: { ...(lands !== undefined ? { status: lands } : {}), before: at, ...perCard(id) },
      };
    });
    return { moves, stayed };
  }
  return { moves: groupMoves(landing, { status, before }, perCard), stayed };
}
