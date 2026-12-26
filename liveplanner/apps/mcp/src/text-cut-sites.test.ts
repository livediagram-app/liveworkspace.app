import { describe, expect, it } from 'vitest';
import type { PlanState } from '@liveplanner/agent-verbs';
import { ITEM_TYPES } from '@liveplanner/items';
import { VIEW_CARD_TITLE_MAX, boardView } from './board-view';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

const titleShown = (title: string) => {
  const person = { id: 'u1', name: 'Ada', color: '#2563eb' };
  const card = {
    id: 'i1',
    type: 'task',
    key: 1,
    rank: 'a',
    fields: { title, status: 'todo' },
    rev: 1,
  };
  const columns = [{ status: 'todo', name: 'To Do' }];
  const state = {
    items: [{ ...card, createdAt: 1, updatedAt: 1, createdBy: person, updatedBy: person }],
    plan: {
      boards: [
        {
          tabId: 't',
          tabName: 'T',
          elementId: 'b',
          title: 'B',
          kind: 'board',
          types: null,
          columns,
        },
      ],
      statuses: columns,
      types: [...ITEM_TYPES],
      itemTypesRev: 1,
    },
  } as unknown as PlanState;
  return boardView(state).boards[0]?.columns[0]?.cards[0]?.title;
};

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['a card’s title in the view', () => titleShown(over(VIEW_CARD_TITLE_MAX - 1))],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
