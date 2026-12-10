// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePresenceCore, usePresenceState } from './usePresenceState';

describe('usePresenceCore', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('publishes the clock when a peer is first seen or back from away, not on every op', () => {
    const { result } = renderHook(() => usePresenceCore<{ id: string }>(1000));
    const first = result.current.presenceClock;
    act(() => result.current.markSeen('a'));
    const seen = result.current.presenceClock;
    expect(seen).not.toBe(first);
    expect(seen.lastSeen.has('a')).toBe(true);
    act(() => {
      vi.advanceTimersByTime(10);
      result.current.markSeen('a');
    });
    expect(result.current.presenceClock).toBe(seen);
    act(() => {
      vi.advanceTimersByTime(1000);
      result.current.markSeen('a');
    });
    expect(result.current.presenceClock).not.toBe(seen);
  });

  it('holds no cursors of its own; the full state adds them', () => {
    const core = renderHook(() => usePresenceCore<{ id: string }>()).result.current;
    expect('setRemoteCursors' in core).toBe(false);
    const full = renderHook(() => usePresenceState<{ id: string }>()).result.current;
    expect(full.remoteCursors.size).toBe(0);
    expect(typeof full.setRemoteLaserTrails).toBe('function');
    expect(full.followerIds).toEqual([]);
  });
});
