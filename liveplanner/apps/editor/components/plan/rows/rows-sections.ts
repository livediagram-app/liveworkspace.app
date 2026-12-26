// A Rows board's sections (docs/specs/026-plan/board-layouts.md "Sections"), from its projection: a section per
// column by column, or a section per lane of the field it is sectioned by, each lane's rows across the columns in the
// board's column order. Pure.
import type { BoardProjection, Item, ItemPerson, PlanBoardSetup } from '@liveplanner/items';
import { KEEP_STATUS } from '../plan-board-moves';

export interface RowSection {
  // Its own key: its fold, its React key.
  key: string;
  name: string;
  // The column's id, by column.
  columnId?: string;
  // Its colour (a column's, a value's) or a person's disc.
  colour?: string;
  person?: ItemPerson;
  // What a drop names (`data-plan-status`, `data-plan-lane`): a column's status and no lane, or a field section's lane
  // and KEEP_STATUS (an All Cards board's one column's status).
  status: string;
  laneKey: string;
  count: number;
  // A column's WIP limit, and whether it is over.
  limit?: number;
  overLimit: boolean;
  items: readonly Item[];
}

// Folds kept apart from Columns' collapsed lanes (useBoardCollapsed), so neither layout folds the other's.
export const ROWS_FOLD_PREFIX = 'rows:';

// A section's key: its column's, or its field value's.
export const columnSectionKey = (columnId: string) => `c:${columnId}`;
export const laneSectionKey = (laneKey: string) => `l:${laneKey}`;

const NO_ITEMS: readonly Item[] = [];

export function rowSections(
  setup: Pick<PlanBoardSetup, 'allCards'>,
  projection: BoardProjection,
): RowSection[] {
  if (!projection.swimlanes)
    return projection.columns.map((c) => ({
      key: columnSectionKey(c.column.id),
      name: c.column.name,
      columnId: c.column.id,
      ...(c.column.color ? { colour: c.column.color } : {}),
      status: c.column.status,
      laneKey: c.lanes[0]?.laneKey ?? '',
      count: c.count,
      ...(c.column.wipLimit ? { limit: c.column.wipLimit } : {}),
      overLimit: c.overLimit,
      items: c.lanes[0]?.items ?? NO_ITEMS,
    }));
  const status = setup.allCards
    ? (projection.columns[0]?.column.status ?? KEEP_STATUS)
    : KEEP_STATUS;
  return projection.lanes.map((lane) => {
    const items =
      projection.columns.length === 1
        ? (projection.columns[0]!.lanes.find((l) => l.laneKey === lane.key)?.items ?? NO_ITEMS)
        : projection.columns.flatMap(
            (c) => c.lanes.find((l) => l.laneKey === lane.key)?.items ?? NO_ITEMS,
          );
    return {
      key: laneSectionKey(lane.key),
      name: lane.label,
      ...(lane.colour ? { colour: lane.colour } : {}),
      ...(lane.person ? { person: lane.person } : {}),
      status,
      laneKey: lane.key,
      count: items.length,
      overLimit: false,
      items,
    };
  });
}

// The rows as drawn, top to bottom, folded sections left out: what Up and Down move through. A card holding several
// values is a row in each of its sections.
export function drawnRows(
  sections: readonly RowSection[],
  folded: ReadonlySet<string>,
): { itemId: string; section: RowSection }[] {
  return sections.flatMap((section) =>
    folded.has(ROWS_FOLD_PREFIX + section.key)
      ? []
      : section.items.map((i) => ({ itemId: i.id, section })),
  );
}

// The section a card is drawn in: `key`'s when it is there (a card holding several values is in several), else the
// first.
export function sectionOf(sections: readonly RowSection[], itemId: string, key?: string): number {
  const holds = (s: RowSection) => s.items.some((i) => i.id === itemId);
  const at = key === undefined ? -1 : sections.findIndex((s) => s.key === key && holds(s));
  return at >= 0 ? at : sections.findIndex(holds);
}
