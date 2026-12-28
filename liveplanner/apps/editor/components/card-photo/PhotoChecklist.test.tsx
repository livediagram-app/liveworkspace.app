// @vitest-environment jsdom
// Add from Photo's checklist (docs/specs/026-plan/card-from-photo.md "The checklist"): a tick per suggestion named for
// its field, "Not in the photo" for an empty row, and each kind changed in place, its value read as the card's field
// reads it; a value that doesn't fit is said and not taken. Enter in the title adds; Shift+Enter adds and opens.
import { useEffect, useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ItemTypeDef } from '@liveplanner/items';
import { NOT_IN_PHOTO, PhotoChecklist } from './PhotoChecklist';
import {
  changeRow,
  markRow,
  reviewFields,
  reviewOf,
  reviewProblem,
  toggleRow,
  type Review,
} from './card-photo-review';

const TYPE: ItemTypeDef = {
  id: 'task',
  label: 'Task',
  newTitle: 'New task',
  glyph: 'item',
  color: '#2563eb',
  fields: [
    'title',
    'description',
    'labels',
    'f-tag',
    'f-where',
    'f-colours',
    'f-damaged',
    'f-seen',
    'f-price',
  ],
  custom: [
    { id: 'f-tag', label: 'Asset Tag', kind: 'text' },
    { id: 'f-where', label: 'Location', kind: 'choice', options: ['Floor 1', 'Floor 2'] },
    { id: 'f-colours', label: 'Colours', kind: 'multichoice', options: ['Black', 'Red'] },
    { id: 'f-damaged', label: 'Damaged', kind: 'checkbox' },
    { id: 'f-seen', label: 'Seen On', kind: 'date' },
    { id: 'f-price', label: 'Price', kind: 'currency' },
  ],
};

// The review as last drawn, for the assertions.
const seen = { review: null as unknown as Review };
function Harness({ onEnter }: { onEnter: (open: boolean) => void }) {
  const [review, setReview] = useState(() =>
    reviewOf(TYPE, {
      title: 'Chair',
      description: '',
      labels: ['Furniture'],
      fields: { 'f-tag': 'LW-1' },
      dropped: 0,
    }),
  );
  useEffect(() => {
    seen.review = review;
  }, [review]);
  return (
    <PhotoChecklist
      rows={review.rows}
      type={TYPE}
      phone={false}
      onToggle={(k) => setReview((r) => toggleRow(r, k))}
      onChange={(k, v) => setReview((r) => changeRow(r, k, v))}
      onWrong={(k, wrong) => setReview((r) => markRow(r, k, wrong))}
      onEnter={onEnter}
    />
  );
}

const valueOf = (name: string) => screen.getByRole('button', { name });

describe('PhotoChecklist', () => {
  it('ticks each suggestion, and says an empty row isn’t in the photo', () => {
    render(<Harness onEnter={() => {}} />);
    const tick = screen.getByRole('checkbox', { name: 'Use the suggested Labels' });
    fireEvent.click(tick);
    expect(tick.getAttribute('aria-checked')).toBe('false');
    expect(reviewFields(seen.review)['labels']).toBeUndefined();
    expect(valueOf('Description').textContent).toBe(NOT_IN_PHOTO);
    expect(valueOf('Location').textContent).toBe(`${NOT_IN_PHOTO} · Choose…`);
  });

  it('changes each kind in place, as the card stores it', () => {
    render(<Harness onEnter={() => {}} />);
    fireEvent.click(valueOf('Location'));
    fireEvent.change(screen.getByRole('combobox', { name: 'Location' }), {
      target: { value: 'Floor 2' },
    });
    fireEvent.click(valueOf('Price'));
    const price = screen.getByRole('textbox', { name: 'Price' });
    fireEvent.change(price, { target: { value: '12.50' } });
    fireEvent.blur(price);
    fireEvent.click(valueOf('Damaged'));
    fireEvent.click(valueOf('Description'));
    const words = screen.getByRole('textbox', { name: 'Description' });
    fireEvent.change(words, { target: { value: 'Black mesh.' } });
    fireEvent.blur(words);
    fireEvent.click(valueOf('Labels'));
    const labels = screen.getByRole('textbox', { name: 'Labels' });
    fireEvent.change(labels, { target: { value: 'Furniture, Repair' } });
    fireEvent.keyDown(labels, { key: 'Enter' });
    fireEvent.click(valueOf('Colours'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Red' }));
    fireEvent.blur(screen.getByRole('group', { name: 'Colours' }));
    expect(reviewFields(seen.review)).toMatchObject({
      title: 'Chair',
      description: 'Black mesh.',
      labels: ['Furniture', 'Repair'],
      'f-where': 'Floor 2',
      'f-price': 12.5,
      'f-damaged': true,
      'f-colours': ['Red'],
    });
    // The person's own value has no tick.
    expect(screen.queryByRole('checkbox', { name: 'Use the suggested Labels' })).toBeNull();
  });

  it('says a value the field doesn’t take, keeping what it held', () => {
    render(<Harness onEnter={() => {}} />);
    fireEvent.click(valueOf('Price'));
    const price = screen.getByRole('textbox', { name: 'Price' });
    fireEvent.change(price, { target: { value: 'a lot' } });
    fireEvent.blur(price);
    expect(screen.getByText('That isn’t a value this field takes.')).toBeTruthy();
    expect(reviewFields(seen.review)['f-price']).toBeUndefined();
    expect(reviewProblem(seen.review)).toBe('Check Price: what you typed isn’t a value it takes.');
    // Escape out of it keeps what it held: nothing holds the add any more.
    fireEvent.click(valueOf('Price'));
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Price' }), { key: 'Escape' });
    expect(reviewProblem(seen.review)).toBeNull();
    // Escape leaves a box unchanged.
    fireEvent.click(valueOf('Asset Tag'));
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Asset Tag' }), { key: 'Escape' });
    expect(reviewFields(seen.review)['f-tag']).toBe('LW-1');
  });

  // docs/specs/004-interface-design/date-fields.md "Typing and saving": leaving a part-typed date emptied it.
  it('keeps a date through a part-typed one, takes a whole one and clears it with Clear', () => {
    render(<Harness onEnter={() => {}} />);
    const seenOn = () => reviewFields(seen.review)['f-seen'];
    fireEvent.click(valueOf('Seen On'));
    const box = () => screen.getByLabelText<HTMLInputElement>('Seen On');
    fireEvent.change(box(), { target: { value: '0002-12-14' } });
    expect(seenOn()).toBeUndefined();
    fireEvent.change(box(), { target: { value: '2026-12-14' } });
    expect(seenOn()).toBe('2026-12-14');
    Object.defineProperty(box(), 'validity', { value: { badInput: true } });
    fireEvent.change(box(), { target: { value: '' } });
    fireEvent.blur(box());
    expect(seenOn()).toBe('2026-12-14');
    fireEvent.click(valueOf('Seen On'));
    const clear = screen.getByRole('button', { name: 'Clear Seen On' });
    // The press doesn't take focus from the box, so the box is still there for the click.
    expect(fireEvent.mouseDown(clear)).toBe(false);
    fireEvent.click(clear);
    expect(seenOn()).toBeUndefined();
  });

  it('adds on Enter in the title, and adds and opens on Shift+Enter', () => {
    const onEnter = vi.fn();
    render(<Harness onEnter={onEnter} />);
    const title = screen.getByRole('textbox', { name: 'Title' });
    fireEvent.change(title, { target: { value: 'Office chair' } });
    fireEvent.keyDown(title, { key: 'Enter' });
    fireEvent.keyDown(title, { key: 'Enter', shiftKey: true });
    expect(onEnter.mock.calls).toEqual([[false], [true]]);
    expect(reviewFields(seen.review)['title']).toBe('Office chair');
  });
});
