import { describe, expect, it } from 'vitest';
import { CUSTOM_FIELD_KINDS, ITEM_TYPES, type ItemTypeDef } from '@liveplanner/items';
import {
  sampleCard,
  sampleDescription,
  sampleText,
  sampleThreadsContext,
  sampleTitle,
} from './item-type-display-sample';

// The type editor's samples (docs/specs/026-plan/item-types.md "Editing a type": Layout): believable values by kind and
// by name, two short threads, and writes that never land.
const TASK = ITEM_TYPES.find((t) => t.id === 'task')!;

describe('the sample card', () => {
  it('titles it by the type’s name, everyday work for any other', () => {
    expect(sampleTitle('Bug')).toBe('Checkout button does nothing on Safari 18');
    expect(sampleTitle('Candidate')).toBe('Senior product designer');
    expect(sampleTitle('Widget')).toBe('Plan the spring release');
    // The description is chosen by the name too, never a bug's for an Idea.
    expect(sampleDescription('Idea')).toContain('Monday email');
    expect(sampleDescription('Bug')).toContain('Safari 18');
    expect(sampleDescription('Widget')).toContain('spring release');
    expect(sampleCard({ ...TASK, label: 'Idea' }).fields['description']).toBe(
      sampleDescription('Idea'),
    );
    expect(sampleCard({ ...TASK, label: 'Idea' }).fields['title']).toBe(
      'Weekly digest email for quiet projects',
    );
  });

  it('fills a Text field by its name', () => {
    expect(sampleText('Browser')).toBe('Safari 18');
    expect(sampleText('App version')).toBe('2.4.1');
    expect(sampleText('Customer')).toBe('Northwind Ltd');
    expect(sampleText('Steps to reproduce')).toBe('Open checkout, add a card, press Pay');
    expect(sampleText('Anything')).toBe('Agreed in Monday’s review');
    expect(sampleText('x'.repeat(50_000))).toBe('Agreed in Monday’s review');
  });

  it('gives every kind of field a value of its kind, or none where it has nothing to show', () => {
    const custom = CUSTOM_FIELD_KINDS.map((kind) => ({
      id: `f-${kind}`,
      label: kind,
      kind,
      options: ['First', 'Second'],
    })) as unknown as NonNullable<ItemTypeDef['custom']>;
    const withTime = [
      { id: 'f-range-time', label: 'When', kind: 'daterange', withTime: true },
      { id: 'f-spent', label: 'Spent', kind: 'duration', timeSpent: true },
      { id: 'f-empty', label: 'Pick', kind: 'choice', options: [] },
    ] as unknown as NonNullable<ItemTypeDef['custom']>;
    const fields = sampleCard({ ...TASK, custom: [...custom, ...withTime] }).fields;
    expect(fields['f-checkbox']).toBe(true);
    expect(fields['f-choice']).toBe('First');
    expect(fields['f-person']).toMatchObject({ name: 'Ana Silva' });
    expect(fields['f-number']).toBe(5);
    expect(fields['f-email']).toBe('sam@example.com');
    expect(fields['f-image']).toBeUndefined();
    expect(fields['f-empty']).toBeUndefined();
    expect(Array.isArray(fields['f-range-time'])).toBe(true);
    expect(fields['f-spent']).toMatchObject({ entries: [{ minutes: 150 }] });
  });

  it('sits in the type’s second state, or its first, or In Progress', () => {
    expect(sampleCard({ ...TASK, statuses: ['a', 'b', 'c'] }).fields['status']).toBe('b');
    expect(sampleCard({ ...TASK, statuses: ['a'] }).fields['status']).toBe('a');
    expect(sampleCard({ ...TASK, statuses: [] }).fields['status']).toBe('In Progress');
  });
});

describe('the sample threads', () => {
  it('holds two threads in the type’s first Comments field, every write refused', async () => {
    const ctx = sampleThreadsContext(TASK, 'sample-card');
    const list = ctx.threads.threadsOf('sample-card');
    expect(list.map((t) => t.comments.map((c) => c.authorName))).toEqual([
      ['Ana Silva', 'Sam Rivera'],
      ['Sam Rivera', 'Ana Silva'],
    ]);
    // The built-in Comments field: threads carry no field.
    expect(list.every((t) => t.field === undefined)).toBe(true);
    expect(ctx.threads.threadsOf('another')).toEqual([]);
    expect(await ctx.threads.act({ kind: 'reply', threadId: list[0]!.id, text: 'x' })).toBe(false);
    expect(ctx.canComment).toBe(true);
    expect(ctx.isEditor).toBe(false);
    ctx.threads.receive({} as never);
    ctx.threads.refetch();
    ctx.threads.focus(null);
    ctx.openCard('x');
    ctx.announce('x');
  });

  it('files them under a type’s own Comments field, and holds none without one', () => {
    const own: ItemTypeDef = {
      ...TASK,
      fields: ['title', 'f-notes'],
      custom: [{ id: 'f-notes', label: 'Notes', kind: 'comments' }],
    };
    const list = sampleThreadsContext(own, 's').threads.threadsOf('s');
    expect(list.every((t) => t.field === 'f-notes')).toBe(true);
    const none: ItemTypeDef = { ...TASK, fields: ['title'] };
    expect(sampleThreadsContext(none, 's').threads.threadsOf('s')).toEqual([]);
  });
});
