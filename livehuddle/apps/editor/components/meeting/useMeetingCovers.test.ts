// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// docs/specs/012-collaboration/meetings.md "The room behind it": the Meeting view covers the Space, whose scene draws
// until it is built and then rests until you go to it.
const release = vi.fn();
const hold = vi.hoisted(() => vi.fn());
vi.mock('@/components/canvas/real-3d/frame-end', () => ({ holdSceneFrames: hold }));

import { useMeetingShown } from '@/lib/meeting/meeting-store';
import { sceneReady } from '@/lib/real-3d/scene-ready';
import { useMeetingCovers } from './useMeetingCovers';

beforeEach(() => {
  sceneReady.resetForTests();
  release.mockReset();
  hold.mockReset().mockReturnValue(release);
});

describe('useMeetingCovers', () => {
  it('says the view is on show while it is mounted', () => {
    const shown = renderHook(() => useMeetingShown());
    expect(shown.result.current).toBe(false);
    const view = renderHook(() => useMeetingCovers());
    expect(shown.result.current).toBe(true);
    view.unmount();
    expect(shown.result.current).toBe(false);
  });

  it('lets the room finish building, then rests it until you leave', () => {
    const view = renderHook(() => useMeetingCovers());
    expect(hold).not.toHaveBeenCalled();
    act(() => sceneReady.arm(true));
    expect(sceneReady.state).toBe('ready');
    expect(hold).toHaveBeenCalledTimes(1);
    expect(release).not.toHaveBeenCalled();
    view.unmount();
    expect(release).toHaveBeenCalledTimes(1);
  });
});
