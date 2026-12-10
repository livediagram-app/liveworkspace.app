import { describe, expect, it, vi } from 'vitest';
import {
  boardSortFieldsOf,
  searchFields,
  searchValues,
  typesOf,
  withInheritance,
  type Item,
  type ItemTypeCatalogue,
  type ItemPatchOf,
  type ItemTypeDef,
} from '@liveplanner/items';
import { applyBoardChanges, type BoardActions } from './plan-ai-board';
import { card, SETUP } from './plan-ai-fixtures';

// Plan AI gives cards a field only once their type has it (docs/specs/026-plan/plan-ai.md "A field goes on the card
// type first", Work Tracker 1616): "add a priority to the cards" left priorities on cards whose type had no Priority,
// so the type's fields, the Filter widget and sort never saw them.

const STORY: ItemTypeDef = {
  id: 'story',
  label: 'Story',
  newTitle: 'New story',
  glyph: 'task',
  color: '#71717a',
  fields: ['title', 'status', 'assignee', 'description'],
};
const IDEA: ItemTypeDef = {
  id: 'idea',
  label: 'Idea',
  newTitle: 'New idea',
  glyph: 'star',
  color: '#d97706',
  fields: ['title', 'status', 'priority'],
};
const CATALOGUE: ItemTypeCatalogue = { version: 1, types: [STORY, IDEA] };
const TYPES = typesOf(CATALOGUE);

const ITEMS: ReadonlyMap<string, Item> = new Map(
  [
    card('s1', 1, { title: 'Sign up', status: 'todo' }, { type: 'story' }),
    card('s2', 2, { title: 'Log in', status: 'todo' }, { type: 'story' }),
    card('s3', 3, { title: 'Dark mode', status: 'done' }, { type: 'idea' }),
  ].map((i) => [i.id, i]),
);

function actions(over: Partial<BoardActions> = {}) {
  const base = {
    addItems: vi.fn(async () => true),
    moveItems: vi.fn(),
    patchItems: vi.fn<(patches: readonly ItemPatchOf[]) => void>(),
    trashItems: vi.fn((ids: readonly string[]) => ids.length),
    catalogue: CATALOGUE as ItemTypeCatalogue | undefined,
    saveCatalogue: vi.fn<(next: ItemTypeCatalogue) => void>(),
  };
  // A Participant's board leaves the card types out (over sets them undefined).
  return Object.assign<typeof base, Partial<BoardActions>>(base, over);
}

const run = (changes: Record<string, unknown>[], a: BoardActions = actions()) =>
  applyBoardChanges({
    setup: SETUP,
    items: ITEMS,
    types: TYPES,
    changes: changes as never,
    actions: a,
  });

const savedTypes = (a: ReturnType<typeof actions>) =>
  withInheritance(typesOf(a.saveCatalogue.mock.calls[0]![0]));

describe('a field the AI gives cards goes on their card type first', () => {
  it('"add a priority to the cards" turns Priority on for the type, then writes the values, filterable and sortable', async () => {
    const a = actions();
    const out = await run(
      [
        { op: 'set', item: '#1', fields: { Priority: 'high' } },
        { op: 'set', item: '#2', fields: { Priority: 'low' } },
        { op: 'set', item: '#3', fields: { Priority: 'urgent' } },
      ],
      a,
    );
    expect(out.lines.filter((l) => !l.ok)).toEqual([]);
    expect(out.lines[0]!.text).toBe('Added the field Priority to Story cards');
    // Once for the type, never again for its next card, and never for a type that has it (Idea).
    expect(out.lines.filter((l) => l.text.startsWith('Added the field'))).toHaveLength(1);
    // The card types first, as one write and one undo step, then the cards' values as one more.
    expect(out.steps).toBe(2);
    expect(a.saveCatalogue).toHaveBeenCalledTimes(1);
    expect(a.saveCatalogue.mock.invocationCallOrder[0]).toBeLessThan(
      a.patchItems.mock.invocationCallOrder[0]!,
    );
    const types = savedTypes(a);
    expect(types.find((t) => t.id === 'story')!.fields).toContain('priority');
    // No custom Priority beside the built-in.
    expect(types.find((t) => t.id === 'story')!.custom ?? []).toEqual([]);
    expect(a.patchItems).toHaveBeenCalledWith([
      { id: 's1', patch: { set: { priority: 'high' } } },
      { id: 's2', patch: { set: { priority: 'low' } } },
      { id: 's3', patch: { set: { priority: 'urgent' } } },
    ]);

    // The board as it is after: the Filter widget offers Priority with its values, and the board sorts by it.
    const after = [...ITEMS.values()].map((i) => ({
      ...i,
      fields: {
        ...i.fields,
        priority: { s1: 'high', s2: 'low', s3: 'urgent' }[i.id as 's1' | 's2' | 's3'],
      },
    }));
    const stories = after.filter((i) => i.type === 'story');
    expect(searchFields(stories, [], types).map((f) => f.by)).toContain('priority');
    expect(
      searchValues(stories, { by: 'priority' }, types)
        .filter((v) => v.count > 0)
        .map((v) => v.label),
    ).toEqual(['High', 'Low']);
    expect(boardSortFieldsOf(types.filter((t) => t.id === 'story')).map((f) => f.id)).toContain(
      'priority',
    );
  });

  it('turns a built-in on for a new card’s type too', async () => {
    const a = actions();
    const out = await run(
      [{ op: 'add', title: 'Reset password', type: 'Story', fields: { Due: '2026-12-24' } }],
      a,
    );
    expect(out.lines.map((l) => l.text)).toEqual([
      'Added the field Due Date to Story cards',
      'Added “Reset password”',
    ]);
    expect(savedTypes(a).find((t) => t.id === 'story')!.fields).toContain('due');
    expect(a.addItems).toHaveBeenCalledWith([
      {
        type: 'story',
        fields: { due: '2026-12-24', title: 'Reset password' },
        place: { status: 'todo' },
      },
    ]);
  });

  it('add_field turns a built-in on for every type the board takes that lacks it', async () => {
    const a = actions();
    const out = await run([{ op: 'add_field', name: 'priority' }], a);
    expect(out.lines).toEqual([{ text: 'Added the field Priority to Story cards', ok: true }]);
    expect(out.steps).toBe(1);
    expect(savedTypes(a).every((t) => t.fields.includes('priority'))).toBe(true);
  });

  it('add_field adds a custom field of its kind, then a set fills it', async () => {
    const a = actions();
    const out = await run(
      [
        { op: 'add_field', type: 'Story', name: 'Points', kind: 'number' },
        { op: 'add_field', type: 'Story', name: 'Area', kind: 'choice', options: ['Web', 'App'] },
        { op: 'set', item: '#1', fields: { Points: 3, Area: 'web' } },
      ],
      a,
    );
    expect(out.lines.filter((l) => !l.ok)).toEqual([]);
    const story = savedTypes(a).find((t) => t.id === 'story')!;
    const points = story.custom!.find((f) => f.label === 'Points')!;
    const area = story.custom!.find((f) => f.label === 'Area')!;
    expect(points.kind).toBe('number');
    expect(area).toMatchObject({ kind: 'choice', options: ['Web', 'App'] });
    expect(story.fields).toEqual(expect.arrayContaining([points.id, area.id]));
    expect(a.patchItems).toHaveBeenCalledWith([
      { id: 's1', patch: { set: { [points.id]: 3, [area.id]: 'Web' } } },
    ]);
    // Both type changes are one write.
    expect(a.saveCatalogue).toHaveBeenCalledTimes(1);
    expect(out.steps).toBe(2);
  });

  it('add_field leaves a type that has the field as it is, and a custom field with no kind is Text', async () => {
    const a = actions();
    const had = await run([{ op: 'add_field', type: 'Idea', name: 'Priority' }], a);
    expect(had.lines).toEqual([{ text: 'Idea cards already have Priority', ok: true }]);
    expect(had.steps).toBe(0);
    expect(a.saveCatalogue).not.toHaveBeenCalled();
    const b = actions();
    await run([{ op: 'add_field', type: 'Story', field: 'Notes' }], b);
    expect(savedTypes(b).find((t) => t.id === 'story')!.custom).toEqual([
      expect.objectContaining({ label: 'Notes', kind: 'text' }),
    ]);
  });

  it('refuses a custom field the type lacks, so the AI adds it first', async () => {
    const a = actions();
    const out = await run([{ op: 'set', item: '#1', fields: { Points: 3 } }], a);
    expect(out.lines).toEqual([
      { text: expect.stringContaining('Story cards have no field "Points"'), ok: false },
    ]);
    expect(a.patchItems).not.toHaveBeenCalled();
    expect(a.saveCatalogue).not.toHaveBeenCalled();
  });

  it('says what can’t be read in an add_field', async () => {
    const a = actions();
    expect((await run([{ op: 'add_field', type: 'Story' }], a)).lines).toEqual([
      { text: 'Say which field to add.', ok: false },
    ]);
    expect(
      (await run([{ op: 'add_field', type: 'Story', name: 'Odd', kind: 'sparkles' }], a)).lines[0]!
        .ok,
    ).toBe(false);
    const none = await applyBoardChanges({
      setup: SETUP,
      items: ITEMS,
      types: [],
      changes: [{ op: 'add_field', name: 'Priority' }],
      actions: a,
    });
    expect(none.lines).toEqual([
      { text: 'This board takes no card type yet: add one in Card Types.', ok: false },
    ]);
    expect(a.saveCatalogue).not.toHaveBeenCalled();
  });

  it('never changes a card type for a Participant: the set is refused in words, add_field too', async () => {
    const a = actions({ catalogue: undefined, saveCatalogue: undefined });
    const set = await run([{ op: 'set', item: '#1', fields: { Priority: 'high' } }], a);
    expect(set.lines).toEqual([
      { text: 'Story cards have no Priority: an Editor can add it in Card Types.', ok: false },
    ]);
    expect(a.patchItems).not.toHaveBeenCalled();
    const add = await run([{ op: 'add_field', type: 'Story', name: 'Priority' }], a);
    expect(add.lines).toEqual([{ text: 'Only an Editor can change card types.', ok: false }]);
    // A field the type has is still theirs to set.
    const own = await run([{ op: 'set', item: '#3', fields: { Priority: 'low' } }], a);
    expect(own.lines.every((l) => l.ok)).toBe(true);
  });
});
