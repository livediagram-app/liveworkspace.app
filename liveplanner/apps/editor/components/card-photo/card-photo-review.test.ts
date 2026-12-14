// Add from Photo's review as a model (docs/specs/026-plan/card-from-photo.md "The checklist"): the rows a type gives,
// unticking and changing a suggestion, switching the type, the card's fields from the rows in use, where the photo
// goes, and the card copy's name.
import { describe, expect, it } from 'vitest';
import type { ItemTypeDef } from '@liveplanner/items';
import {
  changeRow,
  personValue,
  photoHome,
  photoName,
  reviewCleared,
  reviewFields,
  reviewOf,
  reviewTitle,
  suggestionsSaid,
  switchType,
  toggleRow,
} from './card-photo-review';

const TASK: ItemTypeDef = {
  id: 'task',
  label: 'Task',
  newTitle: 'New task',
  glyph: 'item',
  color: '#2563eb',
  fields: ['title', 'description', 'labels', 'assignee', 'f-tag', 'f-where', 'f-damaged'],
  custom: [
    { id: 'f-tag', label: 'Asset Tag', kind: 'text' },
    { id: 'f-where', label: 'Location', kind: 'choice', options: ['Floor 1', 'Floor 2'] },
    { id: 'f-damaged', label: 'Damaged', kind: 'checkbox' },
  ],
};
// Another type: an Asset Tag of the same kind, a Location of another, an Image field, no labels.
const ASSET: ItemTypeDef = {
  id: 'asset',
  label: 'Asset',
  newTitle: 'New asset',
  glyph: 'item',
  color: '#16a34a',
  fields: ['title', 'description', 'g-tag', 'g-where', 'g-pic'],
  custom: [
    { id: 'g-tag', label: 'Asset tag', kind: 'text' },
    { id: 'g-where', label: 'Location', kind: 'text' },
    { id: 'g-pic', label: 'Picture', kind: 'image' },
  ],
};

const CHAIR = {
  title: 'Office chair, left armrest snapped off',
  description: 'Black mesh chair.',
  labels: ['Furniture', 'Repair'],
  fields: { 'f-tag': 'LW-0482', 'f-damaged': true },
  dropped: 0,
};

describe('the rows', () => {
  it('are the title, description, labels and each fillable field, ticked where suggested', () => {
    const review = reviewOf(TASK, CHAIR);
    expect(review.rows.map((r) => [r.name, r.suggested, r.used])).toEqual([
      ['Title', true, true],
      ['Description', true, true],
      ['Labels', true, true],
      ['Asset Tag', true, true],
      ['Location', false, false],
      ['Damaged', true, true],
    ]);
    expect(review.rows.find((r) => r.key === 'f-where')?.options).toEqual(['Floor 1', 'Floor 2']);
    expect(suggestionsSaid(review)).toBe(
      'Suggestions ready: title, description, labels and 2 fields',
    );
  });

  it('are empty to fill in by hand when nothing was read', () => {
    const review = reviewOf(ASSET, null);
    expect(review.rows.every((r) => r.value === undefined && !r.suggested)).toBe(true);
    expect(review.rows.map((r) => r.name)).toEqual([
      'Title',
      'Description',
      'Asset tag',
      'Location',
    ]);
    expect(reviewTitle(review)).toBe('');
    expect(suggestionsSaid(review)).toBe('No suggestions. Fill in the card.');
  });
});

describe('ticks and changes', () => {
  it('unticked, a suggestion stays in view and is not used; ticked back, it is', () => {
    const off = toggleRow(reviewOf(TASK, CHAIR), 'labels');
    const labels = off.rows.find((r) => r.key === 'labels')!;
    expect(labels).toMatchObject({ used: false, suggested: true, value: ['Furniture', 'Repair'] });
    expect(reviewFields(off)['labels']).toBeUndefined();
    expect(reviewCleared(off)).toBe(true);
    const back = toggleRow(off, 'labels');
    expect(reviewFields(back)['labels']).toEqual(['Furniture', 'Repair']);
    // A row with no suggestion has no tick.
    expect(toggleRow(back, 'f-where')).toEqual(back);
  });

  it('a changed value is the person’s: no tick, used while it holds one', () => {
    const changed = changeRow(reviewOf(TASK, CHAIR), 'f-damaged', false);
    expect(changed.rows.find((r) => r.key === 'f-damaged')).toMatchObject({
      suggested: false,
      used: true,
      value: false,
      cleared: true,
    });
    const filled = changeRow(changed, 'f-where', 'Floor 2');
    expect(reviewFields(filled)).toEqual({
      title: 'Office chair, left armrest snapped off',
      description: 'Black mesh chair.',
      labels: ['Furniture', 'Repair'],
      'f-tag': 'LW-0482',
      'f-where': 'Floor 2',
      'f-damaged': false,
    });
    // Emptied, a row is not used.
    expect(reviewFields(changeRow(filled, 'f-tag', '  '))['f-tag']).toBeUndefined();
    expect(reviewCleared(reviewOf(TASK, CHAIR))).toBe(false);
  });

  it('an unticked or emptied title leaves no title, so the card can’t be added', () => {
    expect(reviewTitle(toggleRow(reviewOf(TASK, CHAIR), 'title'))).toBe('');
    expect(reviewTitle(changeRow(reviewOf(TASK, CHAIR), 'title', ' Chair '))).toBe('Chair');
  });
});

describe('switching the type', () => {
  it('keeps the words, and a field only where the new type has one of the same name and kind', () => {
    const switched = switchType(reviewOf(TASK, CHAIR), ASSET);
    expect(switched.typeId).toBe('asset');
    expect(reviewFields(switched)).toEqual({
      title: 'Office chair, left armrest snapped off',
      description: 'Black mesh chair.',
      'g-tag': 'LW-0482',
    });
    // Back again: the labels and fields the other type lacked come back empty.
    const back = switchType(switched, TASK);
    expect(reviewFields(back)['labels']).toBeUndefined();
    expect(reviewFields(back)['f-tag']).toBe('LW-0482');
  });

  it('drops a Choice’s value the new field doesn’t offer', () => {
    const other: ItemTypeDef = {
      ...TASK,
      id: 'other',
      custom: TASK.custom!.map((f) => (f.id === 'f-where' ? { ...f, options: ['Roof'] } : f)),
    };
    const filled = changeRow(reviewOf(TASK, CHAIR), 'f-where', 'Floor 1');
    expect(reviewFields(switchType(filled, other))['f-where']).toBeUndefined();
  });
});

describe('a person’s value', () => {
  it('is read as the card’s own field reads it, or refused', () => {
    expect(personValue(TASK, { key: 'f-where', kind: 'choice' }, 'floor 1')).toEqual({
      value: 'Floor 1',
    });
    expect(personValue(TASK, { key: 'f-where', kind: 'choice' }, 'Attic')).toBeNull();
    expect(personValue(TASK, { key: 'labels', kind: 'labels' }, ['A', 'B'])).toEqual({
      value: ['A', 'B'],
    });
    expect(personValue(TASK, { key: 'description', kind: 'description' }, 'Words')).toEqual({
      value: 'Words',
    });
    expect(personValue(TASK, { key: 'f-tag', kind: 'text' }, '')).toEqual({ value: undefined });
  });
});

describe('where the photo goes', () => {
  it('into Attachments, else the first Image field, else Attachments turned on for an Editor, else nowhere', () => {
    expect(photoHome({ ...TASK, fields: [...TASK.fields, 'attachments'] }, false)).toEqual({
      kind: 'attachments',
    });
    expect(photoHome(ASSET, false)).toEqual({ kind: 'image', fieldId: 'g-pic' });
    expect(photoHome(TASK, true)).toEqual({ kind: 'turn-on' });
    expect(photoHome(TASK, false)).toEqual({ kind: 'none' });
  });

  it('is named from the photo with the copy’s own extension, or the time for a camera shot', () => {
    const at = new Date(2026, 11, 14, 10, 42);
    expect(photoName('IMG_2041.HEIC', 'image/webp', at)).toBe('IMG_2041.webp');
    expect(photoName('chair.png', 'image/jpeg', at)).toBe('chair.jpg');
    expect(photoName('image.jpg', 'image/webp', at)).toBe('Photo 14 Dec 2026, 10.42.webp');
    expect(photoName('', 'image/png', at)).toBe('Photo 14 Dec 2026, 10.42.png');
  });
});
