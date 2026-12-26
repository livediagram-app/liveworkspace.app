// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { endUndoBursts } from '../../lib/undo-bursts';
import { useBurstCheckpoint } from './useBurstCheckpoint';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useBurstCheckpoint', () => {
  it('takes one checkpoint a burst and key, and another once the burst has gone idle', () => {
    const mark = vi.fn();
    const { result } = renderHook(() => useBurstCheckpoint(mark));
    expect(result.current('fill')).toBe(true);
    vi.advanceTimersByTime(400);
    expect(result.current('fill')).toBe(false);
    expect(result.current('opacity')).toBe(true);
    vi.advanceTimersByTime(400);
    expect(result.current('fill')).toBe(false);
    expect(mark).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(500);
    expect(result.current('fill')).toBe(true);
    expect(mark).toHaveBeenCalledTimes(3);
  });

  it('starts a new step after an undo, however soon', () => {
    const mark = vi.fn();
    const { result } = renderHook(() => useBurstCheckpoint(mark));
    result.current('fill');
    endUndoBursts();
    expect(result.current('fill')).toBe(true);
    // The first burst's timer is gone, so it cannot close the second early.
    vi.advanceTimersByTime(499);
    expect(result.current('fill')).toBe(false);
    expect(mark).toHaveBeenCalledTimes(2);
  });
});
