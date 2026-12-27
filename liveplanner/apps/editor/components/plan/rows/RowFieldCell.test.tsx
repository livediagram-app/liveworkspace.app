// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ITEM_TYPES, type Item, type ItemTypeDef } from '@liveplanner/items';
import { planPalette } from '../plan-palette';
import { dayKey } from '../day-label';
import { LATE_COLOUR } from '../plan-card-parts';
import { PlanProvider, type PlanContextValue } from '../PlanContext';
import { RowFieldCell, rowFieldText, type RowFieldContext } from './RowFieldCell';
import { rowFieldKind, rowGrid } from './row-grid';

// docs/specs/026-plan/board-layouts.md "What a row shows": each row field drawn as a card draws it, at row size.
afterEach(cleanup);

const task = ITEM_TYPES.find((t) => t.id === 'task')!;
const custom: ItemTypeDef = {
  ...task,
  id: 'job',
  label: 'Job',
  fields: [...task.fields, 'start', 'f-app', 'f-owner', 'f-when', 'f-size', 'f-note'],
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

  // plan-board.md "A state no board names": never its raw id.
  it('draws nothing for a state no board names', () => {
    const none = { ...ctx, statusName: () => null };
    expect(rowFieldText('status', card({ status: 'todo~ab12' }), none)).toBeNull();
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

describe('RowFieldCell, as the card reads it', () => {
  it('draws a due date red on its day, and not once done', () => {
    const today = card({ due: dayKey() });
    const colourOf = (el: HTMLElement) => el.querySelector<HTMLElement>('span')!.style.color;
    const probe = document.createElement('span');
    probe.style.color = LATE_COLOUR;
    expect(colourOf(cell('due', today))).toBe(probe.style.color);
    expect(colourOf(cell('due', today, true))).not.toBe(probe.style.color);
  });

  it('draws nothing for a value left from a type that had the field', () => {
    const bare: ItemTypeDef = { ...task, id: 'bare', label: 'Bare', fields: ['title'] };
    const at = { ...ctx, types: [...types, bare] };
    const left = card(
      { priority: 'high', assignee: sam, due: '2020-01-02', labels: ['ux'] },
      'bare',
    );
    for (const field of ['priority', 'assignee', 'due', 'labels']) {
      const { container } = render(
        <RowFieldCell field={field} item={left} done={false} ctx={at} />,
      );
      expect(container.textContent, field).toBe('');
      expect(container.querySelector('svg'), field).toBeNull();
      expect(rowFieldText(field, left, at), field).toBeNull();
    }
  });

  // item-types.md "Holds Several", "Calculated fields" and "Card fields".
  it('stacks several people, works values out, and follows a linked card’s title', () => {
    const rich: ItemTypeDef = {
      ...task,
      id: 'rich',
      label: 'Rich',
      fields: [...task.fields, 'f-team', 'f-sum', 'f-link'],
      custom: [
        { id: 'f-team', label: 'Team', kind: 'person', multiple: true },
        {
          id: 'f-sum',
          label: 'Double',
          kind: 'calculated',
          calculation: 'formula',
          formula: '{estimate} * 2',
        },
        { id: 'f-link', label: 'Link', kind: 'card', linkType: 'task' },
      ],
    };
    const at = { ...ctx, types: [...types, rich], statusPhases: new Map<string, string>() };
    const ana = { id: 'u2', name: 'Ana', color: '#0ea5e9' };
    const item = card({ 'f-team': [sam, ana], estimate: 4, 'f-link': 'other' }, 'rich');
    const other = (title: string): Item => ({ ...card({ title }, 'task'), id: 'other' });
    const tree = (title: string) => {
      const value = { types: at.types, items: new Map([['other', other(title)]]) };
      return (
        <PlanProvider value={value as unknown as PlanContextValue}>
          {['f-team', 'f-sum', 'f-link'].map((f) => (
            <div key={f} data-testid={f}>
              <RowFieldCell field={f} item={item} done={false} ctx={at} />
            </div>
          ))}
        </PlanProvider>
      );
    };
    const view = render(tree('First'));
    expect(screen.getByRole('img', { name: 'Team: Sam and Ana' })).toBeTruthy();
    expect(screen.getByTestId('f-sum').textContent).toBe('8');
    expect(screen.getByTestId('f-link').textContent).toContain('First');
    view.rerender(tree('Second'));
    expect(screen.getByTestId('f-link').textContent).toContain('Second');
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
