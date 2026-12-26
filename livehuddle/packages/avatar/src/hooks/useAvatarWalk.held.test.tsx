// @vitest-environment jsdom

import { act, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AVATAR_CONFIG } from '../config';
import { useAvatarWalk } from './useAvatarWalk';

// An arrow held through a jump (docs/specs/008-canvas/avatar-mode.md "Walking"): a portal drops the hold, and the
// key's next repeat walks on from where the character came out, never leaving it standing with the arrow down.

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup() {
  return renderHook(() =>
    useAvatarWalk({
      active: true,
      config: DEFAULT_AVATAR_CONFIG,
      onToggleGender: vi.fn(),
      elements: [],
      mainRef: { current: null },
      wrapperRef: { current: null },
      viewportOffset: { x: 0, y: 0 },
      viewportZoom: 1,
      setViewportOffset: vi.fn(),
      onPresence: vi.fn(),
      peers: 1,
    }),
  );
}
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('an arrow held through a jump', () => {
  it('walks on at its next repeat from where the jump landed', () => {
    const { result } = setup();
    act(() => result.current.teleportTo({ x: 40, y: 60 }));
    act(() => void fireEvent.keyDown(window, { key: 'ArrowRight' }));
    wait(200);
    expect(result.current.readPos()!.x).toBeGreaterThan(40);
    act(() => result.current.teleportTo({ x: 900, y: 700 }, 'far-portal'));
    wait(100);
    act(() => void fireEvent.keyDown(window, { key: 'ArrowRight', repeat: true }));
    wait(200);
    expect(result.current.readPos()!.x).toBeGreaterThan(900);
    act(() => void fireEvent.keyUp(window, { key: 'ArrowRight' }));
    wait(50);
    const stopped = result.current.readPos()!.x;
    wait(200);
    expect(result.current.readPos()!.x).toBe(stopped);
  });
});
