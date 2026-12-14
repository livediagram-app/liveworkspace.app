import { describe, expect, it } from 'vitest';
import type { ItemTypeDef } from './item-types';
import { builtInFieldNamed, builtInsNotOffered, notOfferedWords } from './offered-fields';
import { applyCardTypeChanges } from './type-changes';

// A card holds values only in the fields its type has (docs/specs/026-plan/plan-agents.md "Naming things as people
// do", Work Tracker 1616).

const STORY: ItemTypeDef = {
  id: 'story',
  label: 'Story',
  newTitle: 'New story',
  glyph: 'task',
  color: '#71717a',
  fields: ['title', 'status', 'assignee'],
};
const TASK: ItemTypeDef = {
  ...STORY,
  id: 'task',
  label: 'Task',
  fields: [...STORY.fields, 'priority'],
};
const CATALOGUE = { version: 1, types: [STORY, TASK] };

describe('builtInsNotOffered', () => {
  it('names the built-in fields a write gives that the type lacks, in order', () => {
    expect(
      builtInsNotOffered({ due: '2026-12-01', priority: 'high', assignee: null, 'f-x': 1 }, STORY),
    ).toEqual(['due', 'priority']);
    expect(builtInsNotOffered({ priority: 'high' }, TASK)).toEqual([]);
    // An empty value writes nothing: clearing a value a type no longer shows is never refused.
    expect(builtInsNotOffered({ priority: null, due: undefined, labels: '' }, STORY)).toEqual([]);
  });

  it('never counts Title, Status, the Flag or a custom field', () => {
    expect(
      builtInsNotOffered(
        { title: 'T', status: 'todo', flagged: true, 'f-size': 3 },
        { fields: [] },
      ),
    ).toEqual([]);
  });
});

describe('builtInFieldNamed', () => {
  it('reads a built-in by its id or its own name, as names compare', () => {
    expect(builtInFieldNamed('Priority')).toBe('priority');
    expect(builtInFieldNamed(' priority ')).toBe('priority');
    expect(builtInFieldNamed('Due Date')).toBe('due');
    expect(builtInFieldNamed('due')).toBe('due');
    expect(builtInFieldNamed('Colour')).toBe('color');
    expect(builtInFieldNamed('start-date')).toBe('start');
  });

  it('is null for any other name, Title, Status and the interface’s other names', () => {
    expect(builtInFieldNamed('Story Points')).toBeNull();
    expect(builtInFieldNamed('Title')).toBeNull();
    expect(builtInFieldNamed('Status')).toBeNull();
    expect(builtInFieldNamed('Owner')).toBeNull();
  });
});

describe('notOfferedWords', () => {
  it('names the type and the fields', () => {
    expect(notOfferedWords(STORY, ['priority'])).toBe('Story cards have no Priority');
    expect(notOfferedWords(STORY, ['priority', 'due', 'labels'])).toBe(
      'Story cards have no Priority, Due Date or Labels',
    );
  });
});

describe('change_card_types never makes a custom field named as a built-in', () => {
  it('refuses one beside a built-in the type has', () => {
    const r = applyCardTypeChanges(
      CATALOGUE,
      [
        {
          op: 'set',
          type: 'Task',
          addCustom: [{ name: 'Priority', kind: 'choice', options: ['P1'] }],
        },
      ],
      [],
    );
    expect(r).toMatchObject({
      ok: false,
      message: expect.stringContaining('Task already has the built-in field Priority'),
    });
  });

  it('refuses one on a type without it, naming the addFields that turns it on', () => {
    const r = applyCardTypeChanges(
      CATALOGUE,
      [{ op: 'set', type: 'Story', addCustom: [{ name: 'Due Date', kind: 'date' }] }],
      [],
    );
    expect(r).toMatchObject({
      ok: false,
      message: expect.stringContaining(
        '"Due Date" is a built-in field: turn it on with "due" in addFields',
      ),
    });
    // The built-in, turned on, is the way.
    const on = applyCardTypeChanges(
      CATALOGUE,
      [{ op: 'set', type: 'Story', addFields: ['priority'] }],
      [],
    );
    expect(on.ok && on.catalogue!.types.find((t) => t.id === 'story')!.fields).toContain(
      'priority',
    );
  });

  it('still makes a custom field of any other name', () => {
    const r = applyCardTypeChanges(
      CATALOGUE,
      [{ op: 'set', type: 'Story', addCustom: [{ name: 'Owner', kind: 'person' }] }],
      [],
    );
    expect(r.ok).toBe(true);
  });
});
