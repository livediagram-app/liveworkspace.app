import { describe, expect, it } from 'vitest';
import { ITEM_TYPES, presetSetup, projectBoard, type PlanBoardSetup } from '@liveplanner/items';
import { resolveEditorCapabilities } from '@/lib/editor-capabilities';
import { chipEntryCell, chipsShown } from './card-type-chips';

// docs/specs/026-plan/plan-board.md "Card type chips".
const kanban = presetSetup('kanban');
const statusNames = new Map(kanban.columns.map((c) => [c.status, c.name]));
const shown = (over: Partial<Parameters<typeof chipsShown>[0]> = {}) =>
  chipsShown({
    interactive: true,
    canEditCards: true,
    phone: false,
    simplified: false,
    setup: kanban,
    types: ITEM_TYPES,
    ...over,
  });

describe('who sees the card type chips', () => {
  it('shows them to an Editor and a Participant, never a Viewer (share roles: a card is a Participant’s to add)', () => {
    const can = (level: 'edit' | 'participate' | 'view') =>
      resolveEditorCapabilities({ level, adderKey: 'k' }).planCards;
    expect(shown({ canEditCards: can('edit') })).toBe(true);
    expect(shown({ canEditCards: can('participate') })).toBe(true);
    expect(shown({ canEditCards: can('view') })).toBe(false);
  });

  it('hides them outside Plan mode, on a phone and in a Dashboard slot', () => {
    expect(shown({ interactive: false })).toBe(false);
    expect(shown({ phone: true })).toBe(false);
    expect(shown({ simplified: true })).toBe(false);
  });

  it('hides them on an Archive board, a board not set up and a board taking no types', () => {
    expect(shown({ setup: { ...kanban, archive: true } })).toBe(false);
    expect(shown({ setup: { ...kanban, columns: [] } })).toBe(false);
    expect(shown({ types: [] })).toBe(false);
  });
});

describe('where a chip’s click opens its title box (Work Tracker 1642)', () => {
  it('opens in the column of the type’s starting status, in the first row', () => {
    const projection = projectBoard(kanban, new Map(), undefined, ITEM_TYPES, statusNames);
    expect(chipEntryCell(projection, ITEM_TYPES, 'task', statusNames)).toEqual({
      status: 'todo',
      laneKey: projection.lanes[0]!.key,
    });
  });

  it('falls back to the board’s first column when it has no column for the starting status', () => {
    const setup: PlanBoardSetup = {
      ...kanban,
      columns: kanban.columns.filter((c) => c.status !== 'todo' && c.status !== 'backlog'),
    };
    const names = new Map(setup.columns.map((c) => [c.status, c.name]));
    const projection = projectBoard(setup, new Map(), undefined, ITEM_TYPES, names);
    expect(chipEntryCell(projection, ITEM_TYPES, 'task', names)?.status).toBe(
      setup.columns[0]!.status,
    );
  });

  it('opens in the first row on a board with swimlanes', () => {
    const setup: PlanBoardSetup = { ...kanban, swimlaneBy: 'priority' };
    const projection = projectBoard(setup, new Map(), undefined, ITEM_TYPES, statusNames);
    expect(projection.swimlanes).toBe(true);
    expect(chipEntryCell(projection, ITEM_TYPES, 'task', statusNames)?.laneKey).toBe(
      projection.lanes[0]!.key,
    );
  });

  it('opens nothing on a board with no columns', () => {
    const setup: PlanBoardSetup = { ...kanban, columns: [] };
    const projection = projectBoard(setup, new Map(), undefined, ITEM_TYPES, statusNames);
    expect(chipEntryCell(projection, ITEM_TYPES, 'task', statusNames)).toBeNull();
  });
});
