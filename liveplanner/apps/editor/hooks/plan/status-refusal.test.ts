import { describe, expect, it } from 'vitest';
import { ITEM_TYPES, type Item } from '@liveplanner/items';
import {
  cardsMovingRefused,
  cardsStayedMessage,
  moveStatusRefusal,
  typeStatusRefusal,
  columnCardMoves,
} from './status-refusal';

// docs/specs/026-plan/item-types.md "An item type": only a move into a left-out status is refused.
const types = ITEM_TYPES.map((t) => (t.id === 'task' ? { ...t, excludedStatuses: ['done'] } : t));
const name = (s: string) => ({ todo: 'To Do', done: 'Done' })[s] ?? s;
const card = (id: string, type: string, status?: string): Pick<Item, 'id' | 'type' | 'fields'> => ({
  id,
  type,
  fields: status ? { title: id, status } : { title: id },
});

describe('typeStatusRefusal', () => {
  it('refuses a left-out status by name, and lets any other through', () => {
    expect(typeStatusRefusal(types, 'task', 'done', name)).toBe("Task cards can't be Done");
    expect(typeStatusRefusal(types, 'task', 'todo', name)).toBeNull();
    expect(typeStatusRefusal(types, 'note', 'done', name)).toBeNull();
    expect(typeStatusRefusal(types, 'task', null, name)).toBeNull();
  });
});

describe('moveStatusRefusal', () => {
  it('never refuses the status the card is in: it may be reordered there or change lanes', () => {
    expect(
      moveStatusRefusal(types, card('a', 'task', 'done'), { status: 'done' }, name),
    ).toBeNull();
    expect(moveStatusRefusal(types, card('a', 'task', 'done'), {}, name)).toBeNull();
    expect(
      moveStatusRefusal(types, card('a', 'task', 'done'), { status: 'todo' }, name),
    ).toBeNull();
  });

  it('refuses a move into a left-out status', () => {
    expect(moveStatusRefusal(types, card('a', 'task', 'todo'), { status: 'done' }, name)).toBe(
      "Task cards can't be Done",
    );
  });

  it('checks the type a swimlane by type gives the card, not the one it has', () => {
    expect(
      moveStatusRefusal(types, card('a', 'note', 'todo'), { status: 'done', type: 'task' }, name),
    ).toBe("Task cards can't be Done");
    expect(
      moveStatusRefusal(types, card('a', 'task', 'todo'), { status: 'done', type: 'note' }, name),
    ).toBeNull();
  });
});

describe('a removed column’s cards', () => {
  it('names the cards whose type leaves the target out, and says so once', () => {
    const cards = [
      card('a', 'task', 'doing'),
      card('b', 'note', 'doing'),
      card('c', 'task', 'doing'),
    ];
    expect([...cardsMovingRefused(cards, types, 'done')]).toEqual(['a', 'c']);
    expect(cardsMovingRefused(cards, types, 'todo').size).toBe(0);
    expect(cardsStayedMessage(1, 'Done')).toBe("1 card stayed: it can't move into Done");
    expect(cardsStayedMessage(2, 'Done')).toBe("2 cards stayed: they can't move into Done");
  });
});

describe('columnCardMoves', () => {
  it('moves every card but those that stay, as one batch to the end of the new column', () => {
    const moving = Array.from({ length: 500 }, (_, i) => ({ id: `c${i}` }));
    const moves = columnCardMoves(moving, new Set(['c3']), 'done');
    expect(moves).toHaveLength(499);
    expect(moves[0]).toEqual({ id: 'c0', move: { status: 'done', before: null } });
    expect(moves.some((m) => m.id === 'c3')).toBe(false);
  });
});

// docs/specs/026-plan/card-conditions.md "Entry Rules": a move into a state is refused until the card meets its rules,
// as a drag, the palette, a keyboard move, the card menu and a removed column's cards check it.
describe("a state's Entry Rules", () => {
  const ruled = ITEM_TYPES.map((t) =>
    t.id === 'task'
      ? {
          ...t,
          fields: [...t.fields, 'f-poc'],
          custom: [{ id: 'f-poc', label: 'POC Needed', kind: 'checkbox' as const }],
          entryConditions: { done: [{ field: 'f-poc', op: 'ticked' as const }] },
        }
      : t,
  );
  const words = "Can't move into Done until POC Needed is ticked";

  it('refuses a move a card misses the rules of, naming them, and lets it once they are met', () => {
    const todo = card('a', 'task', 'todo');
    expect(moveStatusRefusal(ruled, todo, { status: 'done' }, name)).toBe(words);
    expect(typeStatusRefusal(ruled, 'task', 'done', name, todo)).toBe(words);
    const ticked = { ...todo, fields: { ...todo.fields, 'f-poc': true } };
    expect(moveStatusRefusal(ruled, ticked, { status: 'done' }, name)).toBeNull();
    // Made in the state (no card yet) and already in it: never refused.
    expect(typeStatusRefusal(ruled, 'task', 'done', name)).toBeNull();
    expect(
      moveStatusRefusal(ruled, card('b', 'task', 'done'), { status: 'done' }, name),
    ).toBeNull();
  });

  it('keeps a removed column’s cards that miss the rules where they are', () => {
    const moving = [
      card('a', 'task', 'todo'),
      { ...card('b', 'task', 'todo'), fields: { status: 'todo', 'f-poc': true } },
    ];
    expect([...cardsMovingRefused(moving, ruled, 'done')]).toEqual(['a']);
  });
});
