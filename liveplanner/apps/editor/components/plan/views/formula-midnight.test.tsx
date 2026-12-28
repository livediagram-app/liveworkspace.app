// @vitest-environment jsdom
// A view left open past midnight works out a formula reading the day again (docs/specs/026-plan/item-types.md
// "Formula fields"): the cards Card Search keeps, Cards by Field's bars and a Gantt Chart's lanes.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createShape, type PlanViewRef, type ShapeElement } from '@liveplanner/project';
import type { Item, ItemTypeDef } from '@liveplanner/items';
import { PlanProvider, type PlanContextValue } from '../PlanContext';
import { PlanViewView } from './PlanViewView';

beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 9, 14, 23, 50) }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const PERSON = { id: 'p', name: 'Sam', color: '#2563eb' };
const types = [
  {
    id: 'job',
    label: 'Job',
    color: '#2563eb',
    glyph: 'item',
    newTitle: 'New job',
    fields: ['title', 'status', 'start', 'due', 'f-left'],
    custom: [
      {
        id: 'f-left',
        label: 'Left',
        kind: 'calculated',
        calculation: 'formula',
        formula: 'days({due})',
      },
    ],
  },
] as unknown as ItemTypeDef[];
const job: Item = {
  id: 'a',
  type: 'job',
  key: 1,
  rank: 'i',
  fields: { title: 'Paint', status: 'todo', due: '2026-10-15' },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: PERSON,
  updatedBy: PERSON,
};

function show(planView: PlanViewRef) {
  const plan = {
    items: new Map([[job.id, job]]),
    types,
    status: 'ready',
    canEdit: true,
    canEditCards: true,
    openItem: vi.fn(),
    updateView: vi.fn(),
    statusNames: new Map([['todo', 'To do']]),
    statusPhases: new Map([['todo', 'todo']]),
  } as unknown as PlanContextValue;
  const element = { ...createShape('plan-view', 0, 0), planView } as ShapeElement;
  const { container } = render(
    <PlanProvider value={plan}>
      <PlanViewView element={element} />
    </PlanProvider>,
  );
  return () => container.textContent ?? '';
}
const pastMidnight = () => act(() => void vi.advanceTimersByTime(20 * 60_000));

it('Card Search keeps the cards whose formula matches today', () => {
  show({ view: 'search', filters: [{ by: 'field', field: 'f-left', key: 'f:0' }] } as PlanViewRef);
  expect(screen.queryByText('Paint')).toBeNull();
  pastMidnight();
  expect(screen.getByText('Paint')).toBeTruthy();
});

it.each([
  ['Cards by Field', { view: 'workload', swimlaneBy: 'field', swimlaneField: 'f-left' }],
  ['a Gantt Chart', { view: 'gantt', swimlaneBy: 'field', swimlaneField: 'f-left' }],
])('%s groups by today’s value', (_name, planView) => {
  const text = show(planView as PlanViewRef);
  const before = text();
  pastMidnight();
  expect(text()).not.toBe(before);
});
