import { describe, expect, it } from 'vitest';
import type { Item, ItemTypeDef } from '@liveplanner/items';
import { cardPictureFields, cardPictures } from './card-images';

// docs/specs/026-plan/plan-board.md "Viewing a card's pictures": the card's pictures in the panel's order.

const TYPE: ItemTypeDef = {
  id: 'feedback',
  label: 'Feedback',
  newTitle: 'Feedback',
  glyph: 'task',
  color: '#2563eb',
  fields: ['title', 'f-shot', 'f-designs', 'attachments', 'f-notes'],
  custom: [
    { id: 'f-shot', label: 'Screenshot', kind: 'image' },
    { id: 'f-designs', label: 'Designs', kind: 'image', multiple: true },
    { id: 'f-notes', label: 'Notes', kind: 'text' },
  ],
};
const PERSON = { id: 'p', name: 'Sam', color: '#2563eb' };
const card = (fields: Item['fields']): Item => ({
  id: 'c1',
  type: 'feedback',
  key: 1,
  rank: 'i',
  fields: { title: 'Broken button', ...fields },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: PERSON,
  updatedBy: PERSON,
});

describe('cardPictureFields', () => {
  it('lays the shown tabs out first, then Details, each field once', () => {
    expect(
      cardPictureFields([{ fields: ['a', 'b'] }, { fields: ['c', 'a'] }], ['d', 'b', 'e']),
    ).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});

describe('cardPictures', () => {
  it('walks the fields in order, each field’s pictures in its own order, leaving out PDFs and repeats', () => {
    const item = card({
      'f-shot': 'shot',
      'f-designs': ['d1', 'd2', 'shot'],
      attachments: [
        { id: 'a1', name: 'mock.png', size: 10, type: 'image/png' },
        { id: 'q', name: 'Quote.pdf', size: 10, type: 'application/pdf' },
      ],
      'f-notes': 'not a picture',
    });
    const pictures = cardPictures(item, TYPE, [
      'attachments',
      'f-shot',
      'f-designs',
      'f-notes',
      'f-gone',
    ]);
    expect(pictures).toEqual([
      { id: 'a1', name: 'mock.png', alt: 'mock.png', fileName: 'mock.png' },
      { id: 'shot', name: 'Screenshot', alt: 'Screenshot: image', fileName: 'Screenshot' },
      { id: 'd1', name: 'Designs 1', alt: 'Designs: image 1 of 3', fileName: 'Designs 1' },
      { id: 'd2', name: 'Designs 2', alt: 'Designs: image 2 of 3', fileName: 'Designs 2' },
    ]);
  });

  it('reads an Image field holding a list as its first picture, and an empty card as none', () => {
    expect(cardPictures(card({ 'f-shot': ['x', 'y'] }), TYPE, ['f-shot']).map((p) => p.id)).toEqual(
      ['x'],
    );
    expect(cardPictures(card({}), TYPE, TYPE.fields)).toEqual([]);
  });
});
