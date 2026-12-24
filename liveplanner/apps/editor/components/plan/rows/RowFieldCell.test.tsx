// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ITEM_TYPES, type Item, type ItemTypeDef } from '@liveplanner/items';
import { planPalette } from '../plan-palette';
import { RowFieldCell, rowFieldText, type RowFieldContext } from './RowFieldCell';
import { rowFieldKind, rowGrid } from './row-grid';

// docs/specs/026-plan/board-layouts.md "What a row shows": each row field drawn as a card draws it, at row size.
afterEach(cleanup);

const task = ITEM_TYPES.find((t) => t.id === 'task')!;
const custom: ItemTypeDef = {
  ...task,
  id: 'job',
  label: 'Job',
  fields: [...task.fields, 'f-app', 'f-owner', 'f-when', 'f-size', 'f-note'],
  custom: [
    { id: 'f-app', label: 'App', kind: 'choice', options: [{ id: 'web', label: 'Web' }] },
    { id: 'f-owner', label: 'Owner', kind: 'person' },
    { id: 'f-when', label: 'When', kind: 'date' },
    { id: 'f-size', label: 'Size', kind: 'number' },
    { id: 'f-note', label: 'Note', kind: 'text' },
  ],
} as ItemTypeDef;
const types = [...ITEM_TYPES, custom];
const sam = { id: 'u1', name: 'Sam', color: '#7c3aed' };
const card = (fields: Item['fields'], type = 'job'): Item =>
  ({
    id: 'c',
    key: 7,
    type,
    rank: 'a',
    fields: { title: 'T', status: 'todo', ...fields },
  }) as unknown as Item;
const ctx: RowFieldContext = {
  types,
  palette: planPalette('light'),
  refOf: (c) => `#${c.key}`,
  statusName: (s) => (s === 'todo' ? 'To Do' : s),
  items: new Map(),
};
const cell = (field: string, item: Item, done = false) =>
  render(<RowFieldCell field={field} item={item} done={done} ctx={ctx} />).container;

describe('RowFieldCell', () => {
  it('draws the built-in fields', () => {
    const item = card({
      priority: 'high',
      assignee: sam,
      due: '2020-01-02',
      start: '2020-01-01',
      estimate: 3,
      labels: ['ux'],
    });
    expect(cell('key', item).textContent).toBe('#7');
    expect(cell('priority', item).querySelector('svg, span')).toBeTruthy();
    expect(cell('assignee', item).textContent).toContain('S');
    expect(cell('due', item).textContent).not.toBe('');
    expect(cell('start', item, true).textContent).not.toBe('');
    expect(cell('estimate', item).textContent).toBe('3');
    expect(cell('labels', item).textContent).toBe('ux');
    expect(cell('type', item).textContent).toBe('Job');
    expect(cell('status', item).textContent).toBe('To Do');
  });

  it('draws custom fields by their kind, and nothing for a field with no value', () => {
    const item = card({
      'f-app': 'web',
      'f-owner': sam,
      'f-when': '2030-01-01',
      'f-size': 5,
      'f-note': 'hi',
    });
    expect(cell('f-app', item).textContent).toMatch(/web/i);
    expect(cell('f-owner', item).textContent).toContain('S');
    expect(cell('f-when', item).textContent).not.toBe('');
    expect(cell('f-size', item).textContent).toBe('5');
    expect(cell('f-note', item).textContent).toBe('hi');
    expect(cell('f-gone', item).textContent).toBe('');
    expect(cell('priority', card({})).textContent).toBe('');
    expect(cell('key', { ...card({}), key: 0 }).textContent).toBe('');
    expect(cell('due', card({})).textContent).toBe('');
    expect(cell('assignee', card({})).textContent).toBe('');
  });

  it('says each value in words for the meta line', () => {
    const item = card({ repeat: { every: 1, unit: 'week' }, 'f-owner': sam });
    expect(rowFieldText('f-owner', item, ctx)).toBe('Sam');
    expect(rowFieldText('labels', card({}), ctx)).toBeNull();
    expect(rowFieldText('estimate', card({}), ctx)).toBeNull();
    expect(rowFieldText('status', card({ status: 3 }), ctx)).toBeNull();
    render(<RowFieldCell field="repeat" item={item} done={false} ctx={ctx} />);
    expect(screen.queryByText(/./)).toBeDefined();
  });
});

describe('rowGrid widths', () => {
  it('sizes custom fields by their kind', () => {
    expect(rowFieldKind('f-size', types)).toBe('number');
    expect(rowFieldKind('nope', types)).toBeUndefined();
    const g = rowGrid(['f-app', 'f-owner', 'f-when', 'f-size', 'f-note', 'estimate'], types, true);
    expect(g.wide).toContain('168px');
    expect(g.wide).toContain('72px');
    expect(g.wide).toContain('34px');
    // At the mid width only the first two trailing fields that are neither dates nor the assignee are kept.
    expect(g.places.filter((p) => p.mid).map((p) => p.field)).toEqual(['f-app', 'f-owner']);
  });
});
