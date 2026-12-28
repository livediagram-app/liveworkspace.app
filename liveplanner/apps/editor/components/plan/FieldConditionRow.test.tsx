// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ITEM_TYPES,
  TRASH_STATUS,
  type FieldCondition,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import {
  FieldConditionRow,
  conditionComplete,
  conditionOptions,
  firstCondition,
  type ConditionChoices,
} from './FieldConditionRow';

// docs/specs/026-plan/card-conditions.md "Conditions": one condition built from the type's testable fields, its
// operators by kind, and a value control to match: a list, chips for "is any of", a number, a day or text.
afterEach(cleanup);

const BY = { id: 'p', name: 'Sam', color: '#000' };
const TYPE: ItemTypeDef = {
  ...ITEM_TYPES[1],
  fields: [...ITEM_TYPES[1].fields, 'f-size', 'f-tags', 'f-owner', 'f-spec', 'f-cost'],
  custom: [
    { id: 'f-size', label: 'Size', kind: 'choice', options: ['S', 'M', 'L'] },
    { id: 'f-tags', label: 'Tags', kind: 'multichoice', options: ['a', 'b'] },
    { id: 'f-owner', label: 'Owner', kind: 'person' },
    { id: 'f-spec', label: 'Spec', kind: 'card', linkType: 'task' },
    { id: 'f-cost', label: 'Cost', kind: 'currency' },
  ],
};
const cardOf = (id: string, type: string, title?: string): Item => ({
  id,
  type,
  key: 1,
  rank: 'a',
  fields: title ? { title } : {},
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: BY,
  updatedBy: BY,
});
const CHOICES: ConditionChoices = {
  statuses: [
    { status: 'todo', name: 'To Do' },
    { status: 'done', name: 'Done' },
  ],
  people: [{ id: 'u1', name: 'Priya', color: '#000' }],
  cards: new Map([
    ['c1', cardOf('c1', 'task', 'Spike')],
    ['c2', cardOf('c2', 'note', 'A note')],
    ['c3', cardOf('c3', 'task')],
  ]),
};

function row(value: FieldCondition, type: ItemTypeDef = TYPE, choices = CHOICES) {
  const onChange = vi.fn<(c: FieldCondition) => void>();
  render(
    <FieldConditionRow
      type={type}
      value={value}
      onChange={onChange}
      onRemove={() => {}}
      label="Rule 1"
      choices={choices}
    />,
  );
  return { onChange, group: screen.getByRole('group', { name: 'Rule 1' }) };
}

describe('the condition row', () => {
  it('starts on the first testable field and picks a new field’s first test and value', () => {
    expect(firstCondition(TYPE, CHOICES)).toEqual({ field: 'title', op: 'not_empty' });
    expect(firstCondition({ fields: ['links'], custom: [] }, CHOICES)).toBeNull();
    const { onChange, group } = row({ field: 'title', op: 'not_empty' });
    fireEvent.change(within(group).getByRole('combobox', { name: 'Field' }), {
      target: { value: 'f-size' },
    });
    expect(onChange).toHaveBeenLastCalledWith({ field: 'f-size', op: 'is', value: 'S' });
    fireEvent.change(within(group).getByRole('combobox', { name: 'Field' }), {
      target: { value: 'assignee' },
    });
    expect(onChange).toHaveBeenLastCalledWith({ field: 'assignee', op: 'not_empty' });
  });

  it('keeps the value from is to is not, and starts it again for is any of', () => {
    const { onChange, group } = row({ field: 'f-size', op: 'is', value: 'M' });
    const test = within(group).getByRole('combobox', { name: 'Test' });
    fireEvent.change(test, { target: { value: 'is_not' } });
    expect(onChange).toHaveBeenLastCalledWith({ field: 'f-size', op: 'is_not', value: 'M' });
    fireEvent.change(test, { target: { value: 'any_of' } });
    expect(onChange).toHaveBeenLastCalledWith({ field: 'f-size', op: 'any_of', value: [] });
    fireEvent.change(test, { target: { value: 'empty' } });
    expect(onChange).toHaveBeenLastCalledWith({ field: 'f-size', op: 'empty' });
  });

  it('ticks options for is any of, asking for one until there is', () => {
    const { onChange, group } = row({ field: 'f-tags', op: 'any_of', value: [] });
    expect(screen.getByText('Pick at least one.')).toBeTruthy();
    fireEvent.click(within(group).getByRole('button', { name: 'a' }));
    expect(onChange).toHaveBeenLastCalledWith({ field: 'f-tags', op: 'any_of', value: ['a'] });
    cleanup();
    const ticked = row({ field: 'priority', op: 'any_of', value: ['high'] });
    const high = within(ticked.group).getByRole('button', { name: 'High' });
    expect(high.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(high);
    expect(ticked.onChange).toHaveBeenLastCalledWith({
      field: 'priority',
      op: 'any_of',
      value: [],
    });
  });

  it('types a number, a day and text', () => {
    const num = row({ field: 'f-cost', op: 'gt', value: 3 });
    fireEvent.change(within(num.group).getByRole('spinbutton', { name: 'Value' }), {
      target: { value: '12' },
    });
    expect(num.onChange).toHaveBeenLastCalledWith({ field: 'f-cost', op: 'gt', value: 12 });
    fireEvent.change(within(num.group).getByRole('spinbutton', { name: 'Value' }), {
      target: { value: '' },
    });
    expect(num.onChange).toHaveBeenLastCalledWith({ field: 'f-cost', op: 'gt' });
    cleanup();
    const day = row({ field: 'due', op: 'before', value: '' });
    fireEvent.change(within(day.group).getByLabelText('Day'), { target: { value: '2026-12-31' } });
    expect(day.onChange).toHaveBeenLastCalledWith({
      field: 'due',
      op: 'before',
      value: '2026-12-31',
    });
    cleanup();
    const text = row({ field: 'labels', op: 'includes', value: '' });
    fireEvent.change(within(text.group).getByRole('textbox', { name: 'Label' }), {
      target: { value: 'urgent' },
    });
    expect(text.onChange).toHaveBeenLastCalledWith({
      field: 'labels',
      op: 'includes',
      value: 'urgent',
    });
  });

  it('picks a person and a state from lists', () => {
    const person = row({ field: 'f-owner', op: 'includes', value: '' });
    const people = within(person.group).getByRole('combobox', { name: 'Value' });
    expect(
      within(people)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Pick a person', 'Priya']);
    fireEvent.change(people, { target: { value: 'u1' } });
    expect(person.onChange).toHaveBeenLastCalledWith({
      field: 'f-owner',
      op: 'includes',
      value: 'u1',
    });
    expect(conditionOptions(TYPE, 'status', 'status', CHOICES)).toEqual([
      { id: 'todo', name: 'To Do' },
      { id: 'done', name: 'Done' },
    ]);
  });

  it('finds any live card of the field’s type by a search, never one in the Trash', () => {
    const many = Array.from({ length: 260 }, (_, i) => cardOf(`m${i}`, 'task', `Filler ${i}`));
    const trashed = cardOf('gone', 'task', 'Spike two');
    trashed.fields['status'] = TRASH_STATUS;
    const cards = new Map([...many, trashed].map((c) => [c.id, c]));
    CHOICES.cards!.forEach((c) => cards.set(c.id, c));
    const { onChange, group } = row({ field: 'f-spec', op: 'includes', value: '' }, TYPE, {
      ...CHOICES,
      cards,
      types: ITEM_TYPES,
    });
    fireEvent.click(within(group).getByRole('button', { name: 'Pick a Card' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('button', { name: /A note/ })).toBeNull();
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Search cards' }), {
      target: { value: 'spike' },
    });
    const list = within(dialog).getByRole('list', { name: 'Cards in this plan' });
    expect(within(list).getAllByRole('button')).toHaveLength(1);
    fireEvent.click(within(list).getByRole('button', { name: /^Spike, / }));
    expect(onChange).toHaveBeenLastCalledWith({ field: 'f-spec', op: 'includes', value: 'c1' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it.each([
    ['c1', 'Card: Spike. Change'],
    ['c3', 'Card: Untitled. Change'],
    ['binned', 'Card: Old (in the Trash). Change'],
    ['deleted', 'Card: A card no longer here. Change'],
  ])('names the card a condition holds: %s', (value, name) => {
    const binned = cardOf('binned', 'task', 'Old');
    binned.fields['status'] = TRASH_STATUS;
    const cards = new Map(CHOICES.cards).set('binned', binned);
    const { group } = row({ field: 'f-spec', op: 'includes', value }, TYPE, { ...CHOICES, cards });
    expect(within(group).getByRole('button', { name })).toBeTruthy();
  });

  it('says a condition whose field is gone is ignored, and knows a whole one', () => {
    row({ field: 'f-gone', op: 'ticked' });
    expect(screen.getByText(/Its field was removed from this type/)).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Test' })).toBeNull();
    expect(conditionComplete({ field: 'f-size', op: 'is', value: 'S' })).toBe(true);
    expect(conditionComplete({ field: 'f-size', op: 'is', value: '' })).toBe(false);
  });
});
