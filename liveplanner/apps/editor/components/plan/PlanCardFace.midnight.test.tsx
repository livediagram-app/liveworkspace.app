// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fromLocalInput, type Item, type ItemFields, type ItemTypeDef } from '@liveplanner/items';
import { PlanCardFace } from './PlanCardFace';
import { PlanProvider, type PlanContextValue } from './PlanContext';
import { planPalette } from './plan-palette';

// A board left open (docs/specs/026-plan/plan-board.md "What the board shows"): what a card shows of the clock moves on
// by itself, with nothing else on the board changing.
beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 9, 14, 23, 50) }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const PERSON = { id: 'p', name: 'Sam Reed', color: '#2563eb' };
const type = {
  id: 'job',
  label: 'Job',
  color: '#2563eb',
  glyph: 'item',
  newTitle: 'New job',
  fields: ['title', 'status', 'due', 'f-left', 'f-call'],
  custom: [
    {
      id: 'f-left',
      label: 'Left',
      kind: 'calculated',
      calculation: 'formula',
      formula: 'days({due})',
    },
    { id: 'f-call', label: 'Call', kind: 'datetime' },
  ],
  display: { detailed: { foot: ['due', 'f-left', 'f-call'] } },
} as unknown as ItemTypeDef;

function face(fields: ItemFields) {
  const item: Item = {
    id: 'a',
    type: 'job',
    key: 7,
    rank: 'i',
    fields: { title: 'A card', ...fields },
    rev: 1,
    createdAt: 0,
    updatedAt: 0,
    createdBy: PERSON,
    updatedBy: PERSON,
  };
  const plan = {
    items: new Map([[item.id, item]]),
    types: [type],
    statusNames: new Map(),
    statusPhases: new Map(),
    presence: new Map(),
  } as unknown as PlanContextValue;
  render(
    <PlanProvider value={plan}>
      <PlanCardFace item={item} palette={planPalette('light', {})} fields={['due']} />
    </PlanProvider>,
  );
}

it('turns a due date overdue, and works a formula by the day out again, at midnight', () => {
  face({ due: '2026-10-14' });
  expect(screen.queryByText(/overdue/)).toBeNull();
  expect(screen.getByText('Left: 0')).toBeTruthy();
  act(() => void vi.advanceTimersByTime(11 * 60_000));
  expect(screen.getByText(/^Due .*, overdue$/)).toBeTruthy();
  expect(screen.getByText('Left: -1')).toBeTruthy();
});

it('turns a Date and Time red once its moment passes', () => {
  face({ 'f-call': fromLocalInput('2026-10-14T23:55')! });
  expect(screen.queryByText(/overdue/)).toBeNull();
  act(() => void vi.advanceTimersByTime(6 * 60_000));
  expect(screen.getByText(/^Call: .*, overdue$/)).toBeTruthy();
});
