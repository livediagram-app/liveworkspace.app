// @vitest-environment jsdom
// The card face's running pill (docs/specs/026-plan/item-types.md "Time Spent") as the editor's build runs it, through
// the React Compiler: what it says to assistive technology keeps up with its clock.
import type { ItemFieldValue } from '@liveplanner/items';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { RunningTimerPill } = await vi.importActual<typeof import('./TimerReadouts')>(
  './TimerReadouts?compiled',
);

beforeEach(() => vi.useFakeTimers({ now: 1_000_000_000 }));
const { TimeSpentField } = await vi.importActual<typeof import('./TimeSpentField')>(
  './TimeSpentField?compiled',
);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('says the minutes run as they pass', () => {
  render(
    <RunningTimerPill
      people={[{ id: 'p', name: 'Sam', color: '#2563eb' }]}
      start={Date.now() - 12 * 60_000}
      border="#000"
    />,
  );
  expect(screen.getByRole('img', { name: 'Timer running: Sam, 12 minutes' })).toBeTruthy();
  act(() => vi.advanceTimersByTime(5 * 60_000));
  expect(screen.getByRole('img', { name: 'Timer running: Sam, 17 minutes' })).toBeTruthy();
});

it('says an entry was yesterday once midnight has passed', () => {
  vi.setSystemTime(new Date(2026, 9, 14, 23, 50));
  const sam = { id: 'p', name: 'Sam', color: '#2563eb' };
  render(
    <TimeSpentField
      id="ts"
      label="Time Spent"
      value={
        {
          people: { p: { name: 'Sam', color: '#2563eb' } },
          entries: [{ id: 'entry001', by: 'p', minutes: 30, at: Date.now() }],
          running: [],
        } as unknown as ItemFieldValue
      }
      self={sam}
      canTrack
      canEditAll
      onTime={vi.fn()}
      announce={vi.fn()}
    />,
  );
  expect(screen.getByText(/Sam · Today/)).toBeTruthy();
  act(() => vi.advanceTimersByTime(20 * 60_000));
  expect(screen.getByText(/Sam · Yesterday/)).toBeTruthy();
});
