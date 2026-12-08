import { describe, expect, it } from 'vitest';
import { ITEM_TYPES } from './item-types';
import { newCardStatusOf } from './new-card-status';

// docs/specs/026-plan/item-types.md "An item type": a card made off a board starts in its type's Default State, else
// the first status its type uses, in the type's order, that the boards name; else nowhere.
describe('newCardStatusOf', () => {
  const task = ITEM_TYPES.find((t) => t.id === 'task')!;
  const custom = { ...ITEM_TYPES[1], id: 'lead', label: 'Lead' };
  const names = new Map([
    ['s-todo', 'To Do'],
    ['s-doing', 'Doing'],
  ]);

  it('takes a built-in type’s Default State by name, in the plan’s own status ids', () => {
    expect(newCardStatusOf(task, names)).toBe('s-todo');
  });

  it('takes the first status the type uses that a board names', () => {
    expect(newCardStatusOf({ ...custom, statuses: ['gone', 's-doing'] }, names)).toBe('s-doing');
  });

  it('is undefined when the boards name none the type uses', () => {
    expect(newCardStatusOf({ ...custom, statuses: [] }, names)).toBeUndefined();
    expect(newCardStatusOf(task, new Map())).toBeUndefined();
  });
});
