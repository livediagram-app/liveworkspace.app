import { describe, expect, it, vi } from 'vitest';
import type { ItemTypeCatalogue, ItemTypeDef } from '@liveplanner/items';
import { offerField } from './offer-field';
import type { PlanContextValue } from './PlanContext';

// Add to {Type} (docs/specs/026-plan/plan-board.md "A built-in value its type doesn't offer", Work Tracker 1616): the
// field turned on for the card type in one card type write; no card is written, so every value they hold stays.

const STORY: ItemTypeDef = {
  id: 'story',
  label: 'Story',
  newTitle: 'Story',
  glyph: 'task',
  color: '#2563eb',
  fields: ['title', 'status', 'assignee'],
};

function ctxOf(catalogue: ItemTypeCatalogue | null) {
  return {
    types: catalogue?.types ?? [],
    itemTypes: { catalogue, saveCatalogue: vi.fn() },
    announce: vi.fn(),
    notify: vi.fn(),
  } as unknown as Pick<PlanContextValue, 'itemTypes' | 'types' | 'announce' | 'notify'> & {
    itemTypes: { saveCatalogue: ReturnType<typeof vi.fn> };
    announce: ReturnType<typeof vi.fn>;
    notify: ReturnType<typeof vi.fn>;
  };
}

describe('offerField', () => {
  it('turns the built-in on for the type, as one catalogue write', () => {
    const ctx = ctxOf({ version: 1, types: [STORY] });
    offerField(ctx, 'story', 'priority');
    expect(ctx.itemTypes.saveCatalogue).toHaveBeenCalledTimes(1);
    const saved = ctx.itemTypes.saveCatalogue.mock.calls[0]![0] as ItemTypeCatalogue;
    expect(saved.types[0]!.fields).toEqual(['title', 'status', 'assignee', 'priority']);
    expect(ctx.announce).toHaveBeenCalledWith('Priority added to Story cards');
    expect(ctx.notify).not.toHaveBeenCalled();
  });

  it('says why when the type can’t take it, and saves nothing', () => {
    const ctx = ctxOf(null);
    offerField(ctx, 'story', 'priority');
    expect(ctx.itemTypes.saveCatalogue).not.toHaveBeenCalled();
    expect(ctx.notify).toHaveBeenCalledTimes(1);
    expect(ctx.announce).toHaveBeenCalledWith(ctx.notify.mock.calls[0]![0]);
  });
});
