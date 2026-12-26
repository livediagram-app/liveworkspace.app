import { describe, expect, it, vi } from 'vitest';
import type { Item } from '@liveplanner/items';
import { duplicateItem } from './duplicate-item';

// A card's Duplicate (docs/specs/026-plan/items.md "Repeating cards" "Duplicate"): a plain copy, without the votes or
// the repeat rule, so a Participant may make it and it never repeats beside its source.
describe('duplicateItem', () => {
  it('copies the card without its votes or its repeat rule', () => {
    const addItem = vi.fn(async () => undefined);
    const announce = vi.fn();
    const item = {
      id: 'i1',
      key: 1,
      type: 'task',
      rank: 'a',
      fields: {
        title: 'Weekly report',
        status: 'todo',
        votes: ['u1'],
        repeat: { freq: 'weekly', days: [1], from: '2026-11-02', zone: 'Europe/London' },
      },
    } as unknown as Item;
    duplicateItem({ addItem, announce } as never, item);
    expect(addItem).toHaveBeenCalledWith({
      type: 'task',
      fields: { title: 'Weekly report', status: 'todo' },
      status: 'todo',
      after: 'i1',
    });
    expect(announce).toHaveBeenCalledWith('Card duplicated');
  });

  it("leaves out a Votes field's own votes, the source's Age stamp, its example flag and its form response", () => {
    const addItem = vi.fn(async () => undefined);
    const item = {
      id: 'i1',
      key: 1,
      type: 'idea',
      rank: 'a',
      fields: {
        title: 'Dark mode',
        status: 'doing',
        statusSince: 1_000,
        example: true,
        fromForm: 'form-1:3',
        'f-score': { u1: 3, u2: 1 },
        'f-notes': 'Keep',
      },
    } as unknown as Item;
    const itemTypes = {
      types: [
        {
          id: 'idea',
          label: 'Idea',
          fields: ['title', 'status', 'f-score', 'f-notes'],
          custom: [
            { id: 'f-score', label: 'Score', kind: 'votes' },
            { id: 'f-notes', label: 'Notes', kind: 'text' },
          ],
        },
      ],
    };
    duplicateItem({ addItem, announce: vi.fn(), itemTypes } as never, item);
    expect(addItem).toHaveBeenCalledWith({
      type: 'idea',
      fields: { title: 'Dark mode', status: 'doing', 'f-notes': 'Keep' },
      status: 'doing',
      after: 'i1',
    });
  });
});
