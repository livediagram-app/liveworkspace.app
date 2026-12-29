// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ITEM_TYPES,
  presetSetup,
  type Item,
  type ItemTypeDef,
  type PlanBoardSetup,
} from '@liveplanner/items';
import type { ShapeElement } from '@liveplanner/project';
import { boardCollapsedKey, serialiseBoardCollapsed } from './board-collapse';
import { PlanBoardView } from './PlanBoardView';
import { PlanProvider, type PlanContextValue } from './PlanContext';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';

// docs/specs/026-plan/board-layouts.md "Moving rows", "Sections" and "Empty": a Rows board's keys and Add Card in every
// kind of section.
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const item = (id: string, key: number, status: string, extra: Record<string, unknown> = {}): Item =>
  ({
    id,
    key,
    type: 'task',
    fields: { title: `Card ${key}`, status, ...extra },
    rank: `a${key}`,
    createdAt: 0,
    updatedAt: 0,
  }) as unknown as Item;

const plan = (cards: Item[], over: Partial<PlanContextValue> = {}): PlanContextValue =>
  ({
    items: new Map(cards.map((c) => [c.id, c])),
    types: ITEM_TYPES,
    status: 'ready',
    self: null,
    people: [],
    canEdit: true,
    canEditCards: true,
    canVote: true,
    presence: new Map(),
    statusNames: new Map(),
    statusBoards: new Map(),
    openItemId: null,
    retry: vi.fn(),
    openItem: vi.fn(),
    openNewItem: vi.fn(),
    addItem: vi.fn(),
    moveItem: vi.fn(),
    moveItems: vi.fn(),
    updateBoard: vi.fn(),
    createTypeForBoard: vi.fn(),
    announce: vi.fn(),
    setDragging: vi.fn(),
    ...over,
  }) as unknown as PlanContextValue;

const element = (setup: Partial<PlanBoardSetup> = {}): ShapeElement =>
  ({
    id: 'b1',
    type: 'shape',
    shape: 'plan-board',
    x: 0,
    y: 0,
    width: 1200,
    height: 700,
    planBoard: { ...presetSetup('kanban'), widgets: [], layout: 'rows', ...setup },
  }) as unknown as ShapeElement;

const draw = (value: PlanContextValue, setup?: Partial<PlanBoardSetup>) =>
  render(
    <SelectionStoreProvider store={createSelectionStore()}>
      <PlanProvider value={value}>
        <PlanBoardView element={element(setup)} />
      </PlanProvider>
    </SelectionStoreProvider>,
  );

const sam = { id: 'u1', name: 'Sam', color: '#7c3aed' };
const ana = { id: 'u2', name: 'Ana', color: '#0ea5e9' };
const bo = { id: 'u3', name: 'Bo', color: '#16a34a' };
const task = ITEM_TYPES.find((t) => t.id === 'task')!;
// A type with a Person field that holds several.
const JOB: ItemTypeDef = {
  ...task,
  fields: [...task.fields, 'f-who'],
  custom: [{ id: 'f-who', label: 'Who', kind: 'person', multiple: true }],
};
const BUG: ItemTypeDef = { ...task, id: 'bug', label: 'Bug' };
const byWho = { rows: { sectionBy: 'field' as const, sectionField: 'f-who' } };
const row = (title: string, section?: string): HTMLElement =>
  [...document.querySelectorAll<HTMLElement>('[data-plan-row]')].find(
    (r) =>
      r.textContent?.includes(title) &&
      (!section ||
        r
          .closest('[data-plan-section]')
          ?.querySelector('[aria-expanded]')
          ?.textContent?.includes(section)),
  )!;
const press = (el: HTMLElement, key: string, shiftKey = false) => {
  el.focus();
  fireEvent.keyDown(el, { key, shiftKey });
};
const section = (name: string) =>
  screen
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .closest<HTMLElement>('[data-plan-section]')!;
const typeTitle = (title: string) => {
  const box = screen.getByRole('textbox', { name: /^Card title in/ });
  fireEvent.change(box, { target: { value: title } });
  fireEvent.keyDown(box, { key: 'Enter' });
};

// items.md `doneFrom`, and docs/specs/012-collaboration/README.md "The card lock".
describe('A card moved by key', () => {
  const columns = { layout: undefined, swimlaneBy: 'none' as const };
  const cardEl = (id: string) => document.querySelector<HTMLElement>(`[data-plan-card="${id}"]`)!;

  it('keeps the column it came from into a done one, and drops it on the way out', async () => {
    const value = plan([item('i1', 1, 'review'), item('i2', 2, 'done', { doneFrom: 'review' })]);
    draw(value, columns);
    await screen.findByText('Card 1');
    press(cardEl('i1'), 'ArrowRight', true);
    expect(value.moveItem).toHaveBeenLastCalledWith(
      'i1',
      expect.objectContaining({ status: 'done', set: { doneFrom: 'review' } }),
    );
    press(cardEl('i2'), 'ArrowLeft', true);
    expect(value.moveItem).toHaveBeenLastCalledWith(
      'i2',
      expect.objectContaining({ status: 'review', clear: ['doneFrom'] }),
    );
  });

  it.each([
    ['Columns', columns],
    ['Rows', {}],
  ])('stays where somebody else has it open, in %s', async (_, setup) => {
    const trashItem = vi.fn();
    const value = plan([item('i1', 1, 'todo')], {
      trashItem,
      cardLocks: new Map([['i1', [{ id: 'u1', name: 'Sam', color: '#7c3aed' }]]]),
      presence: new Map([['i1', { name: 'Sam', color: '#7c3aed', locked: true } as never]]),
    });
    draw(value, setup);
    await screen.findByText('Card 1');
    press(cardEl('i1'), 'ArrowRight', true);
    press(cardEl('i1'), 'Delete');
    expect(value.moveItem).not.toHaveBeenCalled();
    expect(trashItem).not.toHaveBeenCalled();
    expect(value.announce).toHaveBeenLastCalledWith(expect.stringContaining('Sam is editing it'));
    const tick = document.querySelector<HTMLButtonElement>('[data-row-tick]');
    if (tick) {
      fireEvent.click(tick);
      expect(value.moveItem).not.toHaveBeenCalled();
    }
  });
});

describe('Rows keys', () => {
  it('works a card whose column is collapsed in Columns', async () => {
    const shut = serialiseBoardCollapsed({ columns: new Set(['todo']), lanes: new Set() })!;
    localStorage.setItem(boardCollapsedKey('b1'), shut);
    const value = plan([item('i1', 1, 'todo')]);
    draw(value);
    await screen.findByText('Card 1');
    press(row('Card 1'), 'Enter');
    expect(value.openItem).toHaveBeenCalledWith('i1');
  });

  it('gives a card the section’s value on an All Cards board, never the board’s own status', async () => {
    const value = plan([item('i1', 1, 'todo', { priority: 'high' }), item('i2', 2, 'todo')]);
    draw(value, { ...presetSetup('all-cards'), layout: 'rows', rows: { sectionBy: 'priority' } });
    await screen.findByText('Card 1');
    press(row('Card 1'), 'ArrowRight', true);
    expect(value.moveItem).toHaveBeenCalledWith('i1', {
      status: 'todo',
      before: null,
      clear: ['priority'],
    });
  });

  it('walks a card with two values in each of its sections, and moves it out of the one pressed', async () => {
    const value = plan(
      [
        item('i1', 1, 'todo', { 'f-who': [ana, bo] }),
        item('i2', 2, 'todo', { 'f-who': [bo] }),
        item('i3', 3, 'todo', { 'f-who': [sam] }),
      ],
      { types: [JOB] },
    );
    draw(value, byWho);
    await screen.findByText('Card 2');
    press(row('Card 1', 'Ana'), 'ArrowDown');
    expect(document.activeElement).toBe(row('Card 1', 'Bo'));
    press(row('Card 1', 'Bo'), 'ArrowDown');
    expect(document.activeElement).toBe(row('Card 2', 'Bo'));
    press(row('Card 1', 'Bo'), 'ArrowRight', true);
    expect(value.moveItem).toHaveBeenCalledWith(
      'i1',
      expect.objectContaining({ set: { 'f-who': [ana, sam] } }),
    );
  });

  it('puts focus on a folded section’s head when a row is moved into it', async () => {
    const value = plan([item('i1', 1, 'todo'), item('i2', 2, 'doing')]);
    draw(value);
    await screen.findByText('Card 1');
    const head = screen.getByRole('button', { name: /^In Progress/ });
    fireEvent.click(head);
    press(row('Card 1'), 'ArrowRight', true);
    expect(value.moveItem).toHaveBeenCalled();
    expect(document.activeElement).toBe(head);
  });

  it('opens no title box on an Archive board', async () => {
    draw(plan([item('i1', 1, 'todo', { archived: true })]), {
      ...presetSetup('archive'),
      layout: 'rows',
    });
    await screen.findByText('Card 1');
    press(row('Card 1'), 'n');
    expect(screen.queryByRole('textbox', { name: /^Card title in/ })).toBeNull();
  });

  it('gives focus back to the section’s Add Card on Escape', async () => {
    draw(plan([item('i1', 1, 'doing', { assignee: sam })]), { rows: { sectionBy: 'assignee' } });
    await screen.findByText('Card 1');
    press(row('Card 1'), 'n');
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Card title in Sam' }), {
      key: 'Escape',
    });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(section('Sam')).getByText('Add Card').closest('button'),
      ),
    );
  });
});

describe('Adding a card in Rows', () => {
  it('adds a card of the section’s type, sectioned by Type', async () => {
    const value = plan([item('i1', 1, 'todo'), { ...item('i2', 2, 'todo'), type: 'bug' }], {
      types: [task, BUG],
    });
    draw(value, { rows: { sectionBy: 'type' }, addTypes: undefined });
    await screen.findByText('Card 2');
    fireEvent.click(within(section('Bug')).getByText('Add Card'));
    typeTitle('Broken');
    expect(value.addItem).toHaveBeenCalledWith(expect.objectContaining({ type: 'bug' }));
  });

  // board-layouts.md "Empty": a board sectioned by a field shows its values' sections and No <Field>, each adding there.
  const LIST: ItemTypeDef = {
    ...task,
    fields: [...task.fields, 'f-list'],
    custom: [{ id: 'f-list', label: 'List', kind: 'choice', options: ['Home', 'Work'] }],
  };
  const addIn = async (section: string) => {
    const list = await screen.findByRole('list', { name: `${section}, 0 items` });
    const at = list.closest<HTMLElement>('[data-plan-section]')!;
    fireEvent.click(within(at).getByText('Add Card'));
  };

  it('draws an empty board sectioned by a field as its sections, No List among them', async () => {
    draw(plan([], { types: [LIST] }), { rows: { sectionBy: 'field', sectionField: 'f-list' } });
    for (const name of ['Home', 'Work', 'No List'])
      expect(await screen.findByRole('list', { name: `${name}, 0 items` })).toBeTruthy();
    expect(screen.queryByText('No Cards Yet')).toBeNull();
    expect(screen.getAllByText('Add Card')).toHaveLength(3);
  });

  it('gives a card added in an empty board’s No List section no value of its own', async () => {
    const listed = plan([], { types: [LIST] });
    draw(listed, { rows: { sectionBy: 'field', sectionField: 'f-list' } });
    await addIn('No List');
    typeTitle('Milk');
    expect(vi.mocked(listed.addItem).mock.calls[0]![0].fields).toEqual({ title: 'Milk' });
  });

  it('gives a card added in an empty board’s value section that value', async () => {
    const listed = plan([], { types: [LIST] });
    draw(listed, { rows: { sectionBy: 'field', sectionField: 'f-list' } });
    await addIn('Work');
    typeTitle('Milk');
    expect(vi.mocked(listed.addItem).mock.calls[0]![0].fields).toEqual(
      expect.objectContaining({ title: 'Milk', 'f-list': 'Work' }),
    );
  });

  it('unfolds the section a chip opens its title box in', async () => {
    draw(plan([item('i1', 1, 'todo')]));
    const head = await screen.findByRole('button', { name: /^To Do/ });
    fireEvent.click(head);
    fireEvent.click(screen.getByRole('button', { name: 'Add a Task' }));
    expect(head.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('textbox', { name: 'Card title in To Do' })).toBeTruthy();
  });

  it('takes a drop on an empty board in each of its sections', async () => {
    draw(plan([]));
    const at = (await screen.findByRole('list', { name: 'To Do, 0 items' })).closest<HTMLElement>(
      '[data-plan-status]',
    );
    expect(at?.dataset.planStatus).toBe('todo');
    expect(at?.dataset.planLane).toBe('');
  });
});

describe('Rows by Type in Columns', () => {
  it('adds a card of the row’s type', async () => {
    const value = plan([item('i1', 1, 'todo'), { ...item('i2', 2, 'todo'), type: 'bug' }], {
      types: [task, BUG],
    });
    draw(value, { layout: undefined, swimlaneBy: 'type', addTypes: undefined });
    const cell = (await screen.findByText('Card 2')).closest<HTMLElement>('[data-plan-status]')!;
    fireEvent.click(within(cell).getByText('Add Card'));
    typeTitle('Broken');
    expect(value.addItem).toHaveBeenCalledWith(expect.objectContaining({ type: 'bug' }));
  });
});
