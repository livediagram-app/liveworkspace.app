import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ITEM_TYPES } from '@liveplanner/items';
import { cardTypeChangeSchema, changeBoardShape, changeItemsShape } from './plan-schema';
import { SERVER_INSTRUCTIONS } from './schema';
import { listedTypes } from '../plan/plan-listing';
import { mcpChangeCardTypes, mcpChangeThreads } from '../verbs/mcp-tools';

// docs/specs/026-plan/plan-agents.md "Unknown names are refused, never stored": a key a change does not take is
// refused too, so a card never quietly lands somewhere other than asked.
const changes = z.object(changeItemsShape).shape.changes;

describe('change_items changes', () => {
  it('takes a column by its status', () => {
    expect(changes.safeParse([{ op: 'add', title: 'Write notes', status: 'To Do' }]).success).toBe(
      true,
    );
  });

  it('refuses a key a change does not take, naming it, rather than dropping it', () => {
    const parsed = changes.safeParse([{ op: 'add', title: 'Write notes', column: 'To Do' }]);
    expect(parsed.success).toBe(false);
    expect(JSON.stringify(parsed.error?.issues)).toContain('column');
    expect(
      changes.safeParse([{ op: 'move', item: '#1', status: 'Done', colum: 'x' }]).success,
    ).toBe(false);
  });
});

// docs/specs/026-plan/plan-agents.md "Changing a board" and "Changing card types": the card sizes are Minimal and
// Detailed; an older prompt's retired Compact still works, read as Detailed (a board) or skipped (a display).
describe('card sizes', () => {
  const board = z.object(changeBoardShape);

  it('offers only minimal and detailed', () => {
    const cardSize = z.toJSONSchema(board, { io: 'input' }).properties?.['cardSize'];
    expect(cardSize).toMatchObject({ enum: ['minimal', 'detailed'] });
    const types = JSON.stringify(z.toJSONSchema(cardTypeChangeSchema, { io: 'input' }));
    expect(types).not.toContain('compact');
    expect(types).toContain('minimal');
  });

  it('reads a board sent as compact as detailed', () => {
    expect(board.parse({ projectId: 'p', board: 'Sprint', cardSize: 'compact' }).cardSize).toBe(
      'detailed',
    );
    expect(board.parse({ projectId: 'p', board: 'Sprint', cardSize: 'minimal' }).cardSize).toBe(
      'minimal',
    );
    expect(board.safeParse({ projectId: 'p', board: 'Sprint', cardSize: 'huge' }).success).toBe(
      false,
    );
  });

  it('skips a display’s compact layout rather than refusing the change', () => {
    const parsed = cardTypeChangeSchema.parse({
      op: 'add',
      name: 'Bug',
      display: { compact: { besideTitle: ['Number'] }, minimal: { afterTitle: ['Assignee'] } },
    });
    expect(parsed.op === 'add' && parsed.display).toEqual({
      minimal: { afterTitle: ['Assignee'] },
    });
  });
});

// docs/specs/026-plan/item-types.md "Card layouts": change_card_types reads and sets a type's layout, and says when
// each one suits.
describe('a card type’s layout', () => {
  it('is taken on add and set, null on set puts the default back', () => {
    expect(
      cardTypeChangeSchema.safeParse({ op: 'add', name: 'Deal', layout: 'card-story' }).success,
    ).toBe(true);
    expect(cardTypeChangeSchema.safeParse({ op: 'set', type: 'Deal', layout: null }).success).toBe(
      true,
    );
    expect(cardTypeChangeSchema.safeParse({ op: 'add', name: 'Deal', layout: null }).success).toBe(
      false,
    );
  });

  it('tells an agent when each layout suits', () => {
    const add = cardTypeChangeSchema.options[0].shape.layout;
    expect(add.description).toContain('card-story (Card Story)');
    expect(add.description).toContain('hiring');
    expect(mcpChangeCardTypes.description).toContain('bento-hero (Bento Hero)');
    expect(SERVER_INSTRUCTIONS).toContain('work-conversation (Work and Conversation)');
    expect(mcpChangeThreads.description).toContain('one-tap answer');
  });

  it('lists every type’s layout, the default too', () => {
    const types = listedTypes([ITEM_TYPES[1], { ...ITEM_TYPES[0], layout: 'bento-hero' }], []);
    expect(types.map((t) => t.layout)).toEqual(['command-center', 'bento-hero']);
  });
});
