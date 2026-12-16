// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ITEM_TYPES,
  type Item,
  type ItemFieldValue,
  type ItemTypeDef,
  type MergeRow,
  type MergeValueKind,
} from '@liveplanner/items';
import type { ActivityContext } from '../threads/activity-words';
import { MergeValue } from './MergeValue';

// The merge view's values (docs/specs/026-plan/items.md "The merge view"), each kind drawn as the panel shows it.
afterEach(cleanup);

const by = { id: 'p', name: 'Sam Lee', color: '#2563eb' };
const linked: Item = {
  id: 'c1',
  type: 'task',
  key: 3,
  rank: 'a',
  fields: { title: 'Pay button' },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: by,
  updatedBy: by,
};
const type: ItemTypeDef = {
  ...ITEM_TYPES[1],
  fields: [...ITEM_TYPES[1].fields, 'f-size', 'f-risk'],
  custom: [
    { id: 'f-size', label: 'Size', kind: 'choice', options: ['S', 'M'] },
    { id: 'f-risk', label: 'Risk', kind: 'risk' } as never,
  ],
};
const ctx: ActivityContext = {
  statusNames: new Map([['doing', 'In Progress']]),
  statusPhases: new Map([['doing', 'doing']]),
  types: ITEM_TYPES,
  type,
  items: new Map([[linked.id, linked]]),
};

const text = (kind: MergeValueKind, value: ItemFieldValue | undefined, field = 'x') => {
  const row: MergeRow = {
    field,
    label: 'X',
    kind,
    keep: value,
    from: value,
    list: false,
    initial: 'keep',
  };
  return render(<MergeValue row={row} value={value} ctx={ctx} />).container.textContent;
};

describe('MergeValue', () => {
  it('draws each kind as the panel reads it', () => {
    expect(text('text', undefined)).toBe('Empty');
    expect(text('text', 'Login')).toBe('Login');
    expect(text('longtext', 'Line\nTwo')).toBe('Line\nTwo');
    expect(text('status', 'doing')).toBe('In Progress');
    expect(text('status', 'odd')).toBe('odd');
    expect(text('priority', 'high', 'priority')).toBe('High');
    expect(text('priority', 'odd', 'priority')).toBe('odd');
    expect(text('priority', 'high', 'f-risk')).not.toBe('');
    expect(text('person', by)).toContain('Sam Lee');
    expect(text('people', [by, 'junk'])).toBe(text('person', by));
    expect(text('labels', ['ui', 'auth'])).toBe('uiauth');
    expect(
      text('checklist', [{ id: 'a', text: 'Fix', done: true }, { id: 'b', text: 'Ship' }, 3]),
    ).toBe('Fix, doneShip');
    expect(
      text('attachments', [
        { id: 'a', name: 'a.png', cover: true },
        { id: 'b', name: 'b.png' },
        'x',
      ]),
    ).toBe('a.pngCoverb.png');
    expect(text('images', ['i1'])).toBe('1 picture');
    expect(text('images', ['i1', 'i2'])).toBe('2 pictures');
    expect(text('cards', ['c1', 'gone'])).toContain('Pay button');
    expect(text('cards', ['gone'])).toBe('Missing card');
    expect(text('value', 'S', 'f-size')).toBe('S');
    expect(text('value', 3, 'estimate')).toBe('3 points');
    expect(text('value', { a: 1 }, 'odd')).toBe('');
  });

  it('shows six entries of a long list, then how many more', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ id: `r${i}`, text: `Row ${i}` }));
    expect(text('checklist', many)).toContain('+3 more');
    const labels = Array.from({ length: 14 }, (_, i) => `l${i}`);
    expect(text('labels', labels)).toContain('+2 more');
  });
});
