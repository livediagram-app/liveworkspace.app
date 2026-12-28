// @vitest-environment jsdom
// The Details view's Updated column (docs/specs/018-explorer/one-explorer.md in each product) as an editor builds it,
// through the React Compiler: how long ago keeps up with the clock while the view stays open.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { DateCell } = await vi.importActual<typeof import('./details-cells')>(
  './details-cells?compiled',
);

beforeEach(() => vi.useFakeTimers({ now: 1_000_000_000 }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('moves on with the clock', () => {
  render(<DateCell at={Date.now()} ago />);
  expect(screen.getByText('Just now')).toBeTruthy();
  act(() => void vi.advanceTimersByTime(5 * 60_000));
  expect(screen.getByText('5 min ago')).toBeTruthy();
});
