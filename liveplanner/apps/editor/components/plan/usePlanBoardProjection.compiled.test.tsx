// @vitest-environment jsdom
// The board's cards as the editor's build works them out, through the React Compiler: a filter by a formula reading
// today() keeps the cards it should once midnight has passed (docs/specs/026-plan/item-types.md "Formula fields").
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Item, ItemTypeDef, PlanBoardSetup, QuickFilter } from '@liveplanner/items';

const { usePlanBoardProjection } = await vi.importActual<typeof import('./usePlanBoardProjection')>(
  './usePlanBoardProjection?compiled',
);

beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 9, 14, 23, 50) }));
afterEach(() => vi.useRealTimers());

const PERSON = { id: 'p', name: 'Sam', color: '#2563eb' };
const types = [
  {
    id: 'job',
    label: 'Job',
    color: '#2563eb',
    glyph: 'item',
    newTitle: 'New job',
    fields: ['title', 'status', 'due', 'f-left'],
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
  fields: { title: 'A', status: 'todo', due: '2026-10-15' },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: PERSON,
  updatedBy: PERSON,
};
const items = new Map([[job.id, job]]);
const setup = {
  title: 'Board',
  columns: [{ id: 'c', name: 'To Do', status: 'todo' }],
  swimlaneBy: 'none',
} as unknown as PlanBoardSetup;
const dueToday: QuickFilter = { filters: [{ by: 'field', field: 'f-left', key: 'f:0' }] };

it('works a filter by the day out again on a new day', () => {
  const { result, rerender } = renderHook(
    ({ today }) =>
      usePlanBoardProjection(setup, items, dueToday, types, undefined, undefined, today),
    { initialProps: { today: 1 } },
  );
  expect(result.current.showsAny).toBe(false);
  vi.setSystemTime(new Date(2026, 9, 15, 0, 5));
  rerender({ today: 2 });
  expect(result.current.showsAny).toBe(true);
});
