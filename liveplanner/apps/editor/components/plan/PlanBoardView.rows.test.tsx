// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, presetSetup, type Item, type PlanBoardSetup } from '@liveplanner/items';
import type { ShapeElement } from '@liveplanner/project';
import { PlanBoardView } from './PlanBoardView';
import { PlanProvider, type PlanContextValue } from './PlanContext';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { PlanDragGhost } from './PlanBoardCells';
import { RowDragGhost } from './rows/RowDragGhost';
import { planPalette } from './plan-palette';
import { requestColumnSettings } from './column-settings-request';
import { act } from '@testing-library/react';

// docs/specs/026-plan/board-layouts.md "Rows": each column a folding section, each card a row with its tick circle;
// a tick is a real move to the done column and an untick puts the card back where it came from.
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

const CARDS = [
  item('i1', 1, 'todo'),
  item('i2', 2, 'doing'),
  item('i3', 3, 'done', { doneFrom: 'doing' }),
];

describe('Rows', () => {
  it('draws each column as a section that folds, each card a row', async () => {
    draw(plan(CARDS));
    const head = await screen.findByRole('button', { name: /^To Do/ });
    expect(head.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('list', { name: 'To Do, 1 item' })).toBeTruthy();
    expect(screen.getByText('Card 1')).toBeTruthy();
    fireEvent.click(head);
    expect(head.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Card 1')).toBeNull();
    fireEvent.click(head);
    expect(await screen.findByText('Card 1')).toBeTruthy();
  });

  it('ticks a card into the done column and remembers where it came from', async () => {
    const value = plan(CARDS);
    draw(value);
    const tick = await screen.findByRole('checkbox', { name: 'Card 2' });
    expect(tick.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(tick);
    expect(value.moveItem).toHaveBeenCalledWith(
      'i2',
      expect.objectContaining({ status: 'done', set: { doneFrom: 'doing' } }),
    );
    expect(value.announce).toHaveBeenCalledWith('Done: Card 2');
  });

  it('unticks a done card back to the column it came from', async () => {
    const value = plan(CARDS);
    draw(value);
    const tick = await screen.findByRole('checkbox', { name: 'Card 3' });
    expect(tick.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(tick);
    expect(value.moveItem).toHaveBeenCalledWith('i3', expect.objectContaining({ status: 'doing' }));
    expect(value.announce).toHaveBeenCalledWith('To do: Card 3');
  });

  it('hides the tick circles when they are turned off', async () => {
    draw(plan(CARDS), { rows: { ticks: false } });
    await screen.findByText('Card 1');
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('keeps the tick circle disabled for a Viewer', async () => {
    draw(plan(CARDS, { canEdit: false, canEditCards: false }));
    const tick = await screen.findByRole('checkbox', { name: 'Card 1' });
    expect((tick as HTMLButtonElement).disabled).toBe(true);
  });

  it('moves a card to the next section with Shift+Right and focus with Down', async () => {
    const value = plan(CARDS);
    draw(value);
    const row = (await screen.findByText('Card 1')).closest('[data-plan-row]') as HTMLElement;
    fireEvent.keyDown(row, { key: 'ArrowRight', shiftKey: true });
    expect(value.moveItem).toHaveBeenCalledWith('i1', expect.objectContaining({ status: 'doing' }));
    expect(value.announce).toHaveBeenCalledWith('Card 1 moved to In Progress');
    row.focus();
    fireEvent.keyDown(row, { key: 'ArrowDown' });
    expect(document.activeElement?.getAttribute('data-plan-card')).toBe('i2');
  });

  // board-layouts.md "Empty": never No Cards Yet; every column an empty section with its own Add Card.
  const COLUMNS = presetSetup('kanban').columns;
  const sectionOf = (name: string) =>
    screen
      .getByRole('list', { name: `${name}, 0 items` })
      .closest<HTMLElement>('[data-plan-section]')!;

  it('draws every column as an empty section on a board with no cards', async () => {
    draw(plan([]));
    await screen.findByRole('list', { name: `${COLUMNS[0]!.name}, 0 items` });
    expect(screen.queryByText('No Cards Yet')).toBeNull();
    expect(document.querySelector('[data-rows-headings]')).toBeTruthy();
    for (const col of COLUMNS) {
      const section = sectionOf(col.name);
      expect(section.dataset.planStatus).toBe(col.status);
      expect(
        within(section).getByRole('button', { name: new RegExp(`^${col.name}`) }),
      ).toBeTruthy();
      expect(within(section).getAllByText('Add Card')).toHaveLength(1);
    }
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('adds from an empty section into that column', async () => {
    const value = plan([]);
    draw(value);
    const col = COLUMNS[2]!;
    await screen.findByRole('list', { name: `${col.name}, 0 items` });
    fireEvent.click(within(sectionOf(col.name)).getByText('Add Card'));
    const box = await screen.findByRole('textbox', { name: `Card title in ${col.name}` });
    fireEvent.change(box, { target: { value: 'Ship it' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(value.addItem).toHaveBeenCalledWith(
      expect.objectContaining({ status: col.status, fields: { title: 'Ship it' } }),
    );
  });

  it('shows a Viewer the empty sections with no Add Card', async () => {
    draw(plan([], { canEdit: false, canEditCards: false }));
    await screen.findByRole('list', { name: `${COLUMNS[0]!.name}, 0 items` });
    for (const col of COLUMNS) expect(sectionOf(col.name)).toBeTruthy();
    expect(screen.queryByText('Add Card')).toBeNull();
    expect(screen.queryByText('No Cards Yet')).toBeNull();
  });

  it('folds an empty section as any section folds', async () => {
    draw(plan([]));
    const col = COLUMNS[1]!;
    await screen.findByRole('list', { name: `${col.name}, 0 items` });
    const head = within(sectionOf(col.name)).getByRole('button', {
      name: new RegExp(`^${col.name}`),
    });
    fireEvent.click(head);
    expect(head.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('list', { name: `${col.name}, 0 items` })).toBeNull();
    expect(screen.getAllByText('Add Card')).toHaveLength(COLUMNS.length - 1);
  });

  it('sections by a field, and a field section keeps the card in its column', async () => {
    const people = [
      item('i1', 1, 'todo', { assignee: { id: 'u1', name: 'Sam', color: '#7c3aed' } }),
    ];
    draw(plan(people), { rows: { sectionBy: 'assignee' } });
    const list = await screen.findByRole('list', { name: /^Sam, 1 item/ });
    expect(within(list).getByText('Card 1')).toBeTruthy();
    expect(document.querySelector('[data-plan-section] [data-plan-status=""]')).toBeNull();
    expect(
      [...document.querySelectorAll('[data-plan-section]')].every(
        (s) => s.getAttribute('data-plan-status') === '',
      ),
    ).toBe(true);
  });

  it('opens a row on a double click and names a done row as done', async () => {
    const value = plan(CARDS);
    draw(value);
    const row = (await screen.findByText('Card 1')).closest('[data-plan-row]') as HTMLElement;
    fireEvent.doubleClick(row);
    expect(value.openItem).toHaveBeenCalledWith('i1');
    expect(row.getAttribute('aria-label')).toContain('Card 1');
    expect(screen.getByRole('list', { name: 'Done, 1 item' })).toBeTruthy();
    expect(
      screen.getByText('Card 3').closest('[data-plan-row]')!.getAttribute('aria-label'),
    ).toContain(', done');
  });
});

describe('RowDragGhost', () => {
  it('draws the carried row with its number, and a count for a group', () => {
    const at = { clientX: 10, clientY: 10, offsetX: 0, offsetY: 0, width: 300, height: 44 };
    render(
      <PlanProvider value={plan(CARDS)}>
        <RowDragGhost
          drag={at}
          pointer={{ get: () => null, subscribe: () => () => {} }}
          item={CARDS[0]!}
          palette={planPalette('light')}
          count={3}
        />
      </PlanProvider>,
    );
    expect(screen.getByText('Card 1')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
  });
});

// plan-board.md "Hide writing": a face-down card's writing never shows on the copy under the pointer either.
describe('a face-down card carried', () => {
  it('hides its title, in Rows and in Columns', () => {
    const at = { clientX: 10, clientY: 10, offsetX: 0, offsetY: 0, width: 300, height: 44 };
    const shared = {
      drag: at,
      pointer: { get: () => null, subscribe: () => () => {} },
      item: { ...CARDS[0]!, createdBy: { id: 'u9', name: 'Kim', color: '#0ea5e9' } },
      palette: planPalette('light'),
      faceDown: true,
    };
    render(
      <PlanProvider value={plan(CARDS)}>
        <RowDragGhost {...shared} />
        <PlanDragGhost {...shared} fields={[]} size="detailed" />
      </PlanProvider>,
    );
    expect(screen.queryByText('Card 1')).toBeNull();
    expect(screen.getByText('Hidden card')).toBeTruthy();
    expect(screen.getByText('Hidden until reveal')).toBeTruthy();
  });
});

describe('Rows column settings and focus', () => {
  it('opens a column section’s settings from its cog, and from Configure’s request', async () => {
    draw(plan(CARDS));
    fireEvent.click(await screen.findByRole('button', { name: 'Open In Progress settings' }));
    expect(await screen.findByRole('dialog', { name: 'In Progress column' })).toBeTruthy();
    cleanup();
    draw(plan(CARDS));
    await screen.findByText('Card 1');
    act(() => requestColumnSettings('review', true));
    expect(await screen.findByRole('dialog', { name: 'Review column' })).toBeTruthy();
  });

  it('opens a column’s settings on a board sectioned by a field, and offers no cog there', async () => {
    const people = [
      item('i1', 1, 'todo', { assignee: { id: 'u1', name: 'Sam', color: '#7c3aed' } }),
    ];
    draw(plan(people), { rows: { sectionBy: 'assignee' } });
    await screen.findByText('Card 1');
    expect(screen.queryByRole('button', { name: /^Open .* settings$/ })).toBeNull();
    act(() => requestColumnSettings('todo', true));
    expect(await screen.findByRole('dialog', { name: 'To Do column' })).toBeTruthy();
  });

  it('offers a Viewer no section cog', async () => {
    draw(plan(CARDS, { canEdit: false, canEditCards: false }));
    await screen.findByText('Card 1');
    expect(screen.queryByRole('button', { name: /^Open .* settings$/ })).toBeNull();
  });

  it('keeps focus on a ticked card’s tick in its new section', async () => {
    const value = plan(CARDS);
    const view = draw(value);
    const tick = await screen.findByRole('checkbox', { name: 'Card 2' });
    tick.focus();
    fireEvent.click(tick);
    const moved = CARDS.map((c) =>
      c.id === 'i2' ? { ...c, fields: { ...c.fields, status: 'done', doneFrom: 'doing' } } : c,
    );
    view.rerender(
      <SelectionStoreProvider store={createSelectionStore()}>
        <PlanProvider value={{ ...value, items: new Map(moved.map((c) => [c.id, c])) }}>
          <PlanBoardView element={element()} />
        </PlanProvider>
      </SelectionStoreProvider>,
    );
    const now = await screen.findByRole('checkbox', { name: 'Card 2' });
    expect(now.getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(now);
    expect(now.closest('[data-plan-section]')!.getAttribute('data-plan-section')).toBe('c:done');
  });
});

// docs/specs/026-plan/plan-board.md "Done columns": on an All Cards board the plan's boards say which cards are done.
describe('done cards on an All Cards board', () => {
  const allCards = (layout: 'rows' | undefined) => ({
    ...presetSetup('all-cards'),
    widgets: ['due' as const],
    ...(layout ? { layout } : { layout: undefined }),
  });
  const cards = [
    item('a', 1, 'todo', { due: '2020-01-01' }),
    item('b', 2, 'done', { due: '2020-01-01' }),
  ];
  const value = () =>
    plan(cards, {
      statusNames: new Map([
        ['todo', 'To Do'],
        ['done', 'Done'],
      ]),
      statusPhases: new Map([
        ['todo', 'todo'],
        ['done', 'done'],
      ]),
    });

  it('strikes the done row through, and counts only the other overdue', async () => {
    draw(value(), allCards('rows'));
    expect((await screen.findByText('Card 2')).style.textDecorationLine).toBe('line-through');
    expect(screen.getByText('Card 1').style.textDecorationLine).toBe('');
    expect(screen.getByRole('button', { name: /overdue/ }).textContent).toBe('1overdue');
  });

  // plan-board.md "A state no board names": the row's Status reads nothing, never the raw id.
  it('never shows the raw id of a state no board names', async () => {
    const lost = plan([...cards, item('c', 3, 'gone~ab12')], {
      statusNames: value().statusNames,
      statusPhases: value().statusPhases,
    });
    draw(lost, { ...allCards('rows'), rows: { fields: ['status'] } });
    expect(await screen.findByText('Card 3')).toBeTruthy();
    expect(screen.getAllByText('To Do').length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toContain('gone~ab12');
  });
});
