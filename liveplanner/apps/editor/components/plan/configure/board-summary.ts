// How each part of a board's set-up stands now, in a few words, for its Fine-Tune tile (docs/specs/026-plan/
// plan-board.md "Configure"): Configure Board's own tiles and a slot board's Configure Board both say it.
import {
  boardAddTypes,
  boardShowsTicks,
  boardSortFieldsOf,
  doneColumnsOf,
  rowFieldLabel,
  rowFieldsOf,
  rowsText,
  tickColumnOf,
  type ItemTypeDef,
  type PlanBoardSetup,
} from '@liveplanner/items';
import type { PlanBoardSectionId } from '@/components/palette/PlanBoardMenuSection';

const LANE_NAMES: Record<PlanBoardSetup['swimlaneBy'], string> = {
  none: 'No rows',
  assignee: 'A row per person',
  type: 'A row per card type',
  priority: 'A row per priority',
  status: 'A row per status',
  field: 'A row per field value',
};

// A built-in section grouping by its name; a field's is its own label already (rowsText).
const SECTION_NAMES: Record<string, string> = {
  assignee: 'Assignee',
  type: 'Card Type',
  priority: 'Priority',
  status: 'Status',
};

export function boardSectionSummary(
  id: PlanBoardSectionId,
  setup: PlanBoardSetup,
  types: readonly ItemTypeDef[],
): string {
  switch (id) {
    case 'columns':
      return `${setup.columns.length} ${setup.columns.length === 1 ? 'column' : 'columns'}`;
    case 'swimlanes':
      return LANE_NAMES[setup.swimlaneBy];
    case 'sort-cards': {
      if (!setup.sortBy?.length) return 'In the order you put them';
      const names = new Map(boardSortFieldsOf(types).map((f) => [f.id, f.label]));
      return setup.sortBy.map((l) => names.get(l.field) ?? 'A field').join(', then ');
    }
    case 'supported-cards': {
      const shown = boardAddTypes(setup, types).length;
      return shown === types.length
        ? `All ${types.length} card ${types.length === 1 ? 'type' : 'types'}`
        : `${shown} of ${types.length} card types`;
    }
    case 'row-sections': {
      const by = rowsText(setup, types).sections;
      return by === 'column' ? 'By column' : `By ${SECTION_NAMES[by] ?? by}`;
    }
    case 'row-fields': {
      const fields = rowFieldsOf(setup, boardAddTypes(setup, types));
      return fields.length ? fields.map((f) => rowFieldLabel(f, types)).join(', ') : 'No fields';
    }
    case 'tick-circles':
      if (setup.archive || setup.allCards || doneColumnsOf(setup).length === 0)
        return 'No done column';
      return boardShowsTicks(setup) ? `On, moves to ${tickColumnOf(setup)!.name}` : 'Off';
    case 'card-layout':
      return setup.cardSize === 'minimal' ? 'Minimal cards' : 'Detailed cards';
  }
}
