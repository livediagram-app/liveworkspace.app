// @vitest-environment jsdom
// One metric board per change of the cards, shared by a Dashboard's metric and field metric slots (dashboard-context
// createMetricBoards, Work Tracker 1995 "Performance"): however many slots read the cards, the board is built once.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { createShape, type ShapeElement } from '@liveplanner/project';
import {
  ITEM_TYPES,
  metricBoard,
  type CustomFieldDef,
  type Item,
  type ItemTypeDef,
  type PlanViewId,
} from '@liveplanner/items';
import { PlanProvider, type PlanContextValue } from '../PlanContext';
import { PlanViewView } from '../views/PlanViewView';
import {
  DashboardContext,
  createMetricBoards,
  type DashboardContextValue,
} from './dashboard-context';

afterEach(cleanup);

const SAM = { id: 'sam', name: 'Sam', color: '#2563eb' };
const cost: CustomFieldDef = { id: 'f-cost', label: 'Total Cost', kind: 'currency' };
const TYPES: ItemTypeDef[] = [
  { ...ITEM_TYPES[0], id: 'task', fields: ['title', 'status', 'f-cost'], custom: [cost] },
];
const card = (id: string, n: number): Item => ({
  id,
  type: 'task',
  key: 1,
  rank: id,
  fields: { title: id, status: 'todo', 'f-cost': n },
  rev: 1,
  createdBy: SAM,
  updatedBy: SAM,
  createdAt: 0,
  updatedAt: 0,
});
const PHASES = new Map([['todo', 'todo' as const]]);
const plan = (items: Item[]) =>
  ({
    items: new Map(items.map((i) => [i.id, i])),
    types: TYPES,
    status: 'ready',
    canEdit: true,
    openItem: vi.fn(),
    updateView: vi.fn(),
    statusNames: new Map(),
    statusPhases: PHASES,
  }) as unknown as PlanContextValue;
const view = (v: string) =>
  ({
    ...createShape('plan-view', 0, 0),
    width: 300,
    height: 160,
    planView: { view: v as PlanViewId },
  }) as ShapeElement;

// Four slots: two Card Metrics and two field metrics, all over every card.
const page = (p: PlanContextValue, metricBoards: DashboardContextValue['metricBoards']) => (
  <PlanProvider value={p}>
    <DashboardContext.Provider value={{ metricBoards } as unknown as DashboardContextValue}>
      {['metric:count', 'metric:progress', 'field:sum:f-cost', 'field:average:f-cost'].map((v) => (
        <PlanViewView key={v} element={view(v)} />
      ))}
    </DashboardContext.Provider>
  </PlanProvider>
);

describe('a Dashboard’s metric board', () => {
  it('is built once per change of the cards, however many metric slots read it', () => {
    const build = vi.fn(metricBoard);
    const boards = createMetricBoards(build);
    const first = plan([card('a', 100), card('b', 200)]);
    const { rerender, getByRole } = render(page(first, boards));
    expect(build).toHaveBeenCalledTimes(1);
    expect(getByRole('group', { name: /^Total Cost Sum: £300/ })).toBeTruthy();
    // Drawn again with the same cards: nothing is built.
    rerender(page(first, boards));
    expect(build).toHaveBeenCalledTimes(1);
    // The cards change: one more, for every slot.
    rerender(page(plan([card('a', 100), card('b', 200), card('c', 50)]), boards));
    expect(build).toHaveBeenCalledTimes(2);
    expect(getByRole('group', { name: /^Total Cost Sum: £350/ })).toBeTruthy();
  });

  it('keeps a board per list of cards, phases and types', () => {
    const build = vi.fn(metricBoard);
    const boards = createMetricBoards(build);
    const items = new Map([['a', card('a', 1)]]);
    const a = boards(items, PHASES, TYPES);
    expect(boards(items, PHASES, TYPES)).toBe(a);
    expect(boards(items, new Map(), TYPES)).not.toBe(a);
    expect(boards(items, new Map(), ITEM_TYPES)).not.toBe(a);
    expect(boards(new Map(items), PHASES, TYPES)).not.toBe(a);
    expect(build).toHaveBeenCalledTimes(4);
  });

  it('is each slot’s own outside a Dashboard', () => {
    const { getByRole } = render(
      <PlanProvider value={plan([card('a', 7)])}>
        <PlanViewView element={view('field:sum:f-cost')} />
      </PlanProvider>,
    );
    expect(getByRole('group', { name: /^Total Cost Sum: £7/ })).toBeTruthy();
  });
});
