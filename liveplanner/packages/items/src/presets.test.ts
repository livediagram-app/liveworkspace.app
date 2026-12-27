import { describe, expect, it } from 'vitest';
import { placeBoard } from './board-place';
import { normaliseBoardSetup } from './board-setup';
import { PLAN_BOARD_PRESET_IDS, freshBoardSetup, presetSetup } from './presets';

// docs/specs/026-plan/board-layouts.md "The Rows presets": the To-Do List, All Cards and Archive open in Rows, every
// other preset in Columns, however the board is made.
const ROWS_PRESETS = ['todo', 'archive', 'all-cards'];

describe('the Rows presets', () => {
  it('name Rows on the To-Do List, All Cards and Archive only', () => {
    expect(PLAN_BOARD_PRESET_IDS.filter((id) => presetSetup(id).layout === 'rows')).toEqual(
      ROWS_PRESETS,
    );
  });

  it('section All Cards by status and keep the others by column, a set-up a board reads unchanged', () => {
    expect(presetSetup('all-cards').rows).toEqual({ sectionBy: 'status' });
    expect(presetSetup('todo').rows).toBeUndefined();
    expect(presetSetup('archive').rows).toEqual({ fields: ['key', 'type', 'assignee', 'labels'] });
    for (const id of ROWS_PRESETS) {
      const setup = presetSetup(id as (typeof PLAN_BOARD_PRESET_IDS)[number]);
      expect(normaliseBoardSetup(setup), id).toMatchObject({ layout: 'rows' });
      expect(normaliseBoardSetup(setup)!.rows, id).toEqual(setup.rows);
    }
  });

  it('are made in Rows wherever a board is placed: the palette and Start Planning, and an agent', () => {
    for (const id of ROWS_PRESETS) {
      expect(freshBoardSetup(id).layout, id).toBe('rows');
      const placed = placeBoard({ preset: id }, [], [], 'b');
      if (!placed.ok) throw new Error(placed.message);
      expect(placed.board.planBoard.layout, id).toBe('rows');
    }
    const kanban = placeBoard({ preset: 'kanban' }, [], [], 'b');
    expect(kanban.ok && kanban.board.planBoard.layout).toBeUndefined();
  });

  it('give way to an agent that names Columns, Rows’ settings kept for later', () => {
    const placed = placeBoard({ preset: 'all-cards', layout: 'columns' }, [], [], 'b');
    if (!placed.ok) throw new Error(placed.message);
    expect(placed.board.planBoard.layout).toBeUndefined();
    expect(placed.board.planBoard.rows).toEqual({ sectionBy: 'status' });
  });
});
