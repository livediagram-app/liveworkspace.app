// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRoomNow } from './use-room-clock';

// docs/specs/009-elements/gathering-pieces.md "Whose clock": what is drawn from the room's time follows it.
const T = Date.UTC(2027, 0, 4, 9, 0, 10);
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useRoomNow', () => {
  it('is read again each minute, and at once when the stamp changes', () => {
    const { result, rerender } = renderHook(({ stamp }) => useRoomNow(stamp), {
      initialProps: { stamp: 1 },
    });
    expect(result.current).toBe(T);
    act(() => void vi.advanceTimersByTime(60_000));
    expect(result.current).toBeGreaterThanOrEqual(T + 50_000);
    vi.advanceTimersByTime(5_000);
    rerender({ stamp: 2 });
    expect(result.current).toBe(T + 65_000);
  });
});
