// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { enterMeeting, leaveMeeting, resetMeeting } from './meeting-store';
import { useWalkIntoMeeting } from './useWalkIntoMeeting';

afterEach(() => resetMeeting());

type Props = Parameters<typeof useWalkIntoMeeting>[0];

// docs/specs/012-collaboration/meetings.md "Starting a Meeting": a Meeting entered while editing puts you on the walk.
describe('useWalkIntoMeeting', () => {
  it('walks you in once the tab is here, once per Meeting', () => {
    const enterWalking = vi.fn();
    enterMeeting('space', 'space');
    const { rerender } = renderHook((p: Props) => useWalkIntoMeeting(p), {
      initialProps: { enabled: true, loaded: false, walking: false, enterWalking },
    });
    expect(enterWalking).not.toHaveBeenCalled();
    rerender({ enabled: true, loaded: true, walking: false, enterWalking });
    expect(enterWalking).toHaveBeenCalledTimes(1);
    // Still in the same Meeting: leaving the walk is yours to keep.
    rerender({ enabled: true, loaded: true, walking: false, enterWalking });
    expect(enterWalking).toHaveBeenCalledTimes(1);
    act(() => {
      leaveMeeting();
      enterMeeting('side-x', 'side');
    });
    expect(enterWalking).toHaveBeenCalledTimes(2);
  });

  it('does nothing while walking already, in an embed, or with no Meeting', () => {
    const enterWalking = vi.fn();
    const { rerender } = renderHook((p: Props) => useWalkIntoMeeting(p), {
      initialProps: { enabled: true, loaded: true, walking: true, enterWalking },
    });
    act(() => enterMeeting('space', 'space'));
    rerender({ enabled: true, loaded: true, walking: false, enterWalking });
    act(() => {
      leaveMeeting();
    });
    rerender({ enabled: false, loaded: true, walking: false, enterWalking });
    act(() => enterMeeting('space', 'space'));
    expect(enterWalking).not.toHaveBeenCalled();
  });
});
