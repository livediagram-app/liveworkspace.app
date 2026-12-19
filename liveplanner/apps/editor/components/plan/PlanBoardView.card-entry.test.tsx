// @vitest-environment jsdom

// A board's title box as the board wires it (docs/specs/026-plan/plan-board.md "Add a card", Work Tracker 1642): Add
// Card and the N key open it in the cell, Enter adds a titled card at the cell's foot without opening it, Shift+Enter
// opens it, and Escape gives focus back to the cell's Add Card.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, presetSetup, type Item } from '@liveplanner/items';
import type { ShapeElement } from '@liveplanner/project';
import { PlanBoardView } from './PlanBoardView';
import { PlanProvider, type PlanContextValue } from './PlanContext';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const card: Item = {
  id: 'i1',
  key: 1,
  type: 'task',
  fields: { title: 'Write the plan', status: 'todo' },
  rank: 'a0',
  createdAt: 0,
  updatedAt: 0,
} as unknown as Item;

const plan = (): PlanContextValue =>
  ({
    items: new Map([[card.id, card]]),
    types: ITEM_TYPES,
    status: 'ready',
    self: null,
    people: [],
    canEdit: true,
    canEditCards: true,
    canVote: true,
    presence: new Map(),
    statusNames: new Map(),
    openItemId: null,
    retry: vi.fn(),
    openItem: vi.fn(),
    openNewItem: vi.fn(),
    addItem: vi.fn(),
    moveItem: vi.fn(),
    updateBoard: vi.fn(),
    createTypeForBoard: vi.fn(),
    announce: vi.fn(),
  }) as unknown as PlanContextValue;

const board: ShapeElement = {
  id: 'b1',
  type: 'shape',
  shape: 'plan-board',
  x: 0,
  y: 0,
  width: 1200,
  height: 600,
  planBoard: { ...presetSetup('kanban'), title: 'Sprint', widgets: [] },
} as unknown as ShapeElement;

const draw = (value: PlanContextValue) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({})),
  );
  render(
    <SelectionStoreProvider store={createSelectionStore()}>
      <PlanProvider value={value}>
        <PlanBoardView element={board} />
      </PlanProvider>
    </SelectionStoreProvider>,
  );
};

const cellOf = (status: string) =>
  document.querySelector<HTMLElement>(`[data-plan-status="${status}"]:not([data-plan-strip])`)!;
const addCardIn = (status: string) =>
  cellOf(status).querySelector<HTMLElement>('[data-add-card-trigger]')!;
const nextFrame = () =>
  act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

describe('a board’s title box', () => {
  it('adds a titled card at the foot of the cell, announced and not opened', async () => {
    const value = plan();
    draw(value);
    fireEvent.click(addCardIn('todo'));
    const box = await screen.findByRole('textbox', { name: 'Card title in To Do' });
    expect(document.activeElement).toBe(box);
    // The button gives way to the box.
    expect(cellOf('todo').querySelector('[data-add-card-trigger]')).toBeNull();
    fireEvent.change(box, { target: { value: 'Ship it' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(value.addItem).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'task',
        status: 'todo',
        after: 'i1',
        fields: { title: 'Ship it' },
      }),
    );
    expect(value.announce).toHaveBeenCalledWith('Task added to To Do');
    expect(value.openItem).not.toHaveBeenCalled();
    expect(value.openNewItem).not.toHaveBeenCalled();
    // Shift+Enter adds the next and opens it in full.
    fireEvent.change(box, { target: { value: 'With detail' } });
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
    const id = (vi.mocked(value.addItem).mock.calls[1]![0] as { id: string }).id;
    expect(value.openItem).toHaveBeenCalledWith(id);
    expect(screen.queryByRole('textbox', { name: 'Card title in To Do' })).toBeNull();
  });

  it('gives focus back to the cell’s Add Card on Escape, adding nothing', async () => {
    const value = plan();
    draw(value);
    fireEvent.click(addCardIn('doing'));
    const box = await screen.findByRole('textbox', { name: /^Card title in / });
    fireEvent.keyDown(box, { key: 'Escape' });
    await nextFrame();
    expect(document.activeElement).toBe(addCardIn('doing'));
    expect(value.addItem).not.toHaveBeenCalled();
  });

  it('opens from a card type chip in the type’s column, expanding it when collapsed', async () => {
    draw(plan());
    fireEvent.click(screen.getByRole('button', { name: 'To Do column settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Column' }));
    expect(screen.getAllByRole('button', { name: /^Expand Column, To Do/ }).length).toBeGreaterThan(
      0,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add a Task' }), { detail: 0 });
    const box = await screen.findByRole('textbox', { name: 'Card title in To Do' });
    expect(screen.getByRole('button', { name: 'Card type: Task' })).toBeTruthy();
    expect(document.activeElement).toBe(box);
    expect(screen.queryByRole('button', { name: /^Expand Column, To Do/ })).toBeNull();
  });

  it('opens in a focused card’s cell on N', async () => {
    draw(plan());
    const item = screen.getByRole('listitem', { name: /Write the plan/ });
    act(() => item.focus());
    fireEvent.keyDown(item, { key: 'n' });
    expect(await screen.findByRole('textbox', { name: 'Card title in To Do' })).toBeTruthy();
  });
});
