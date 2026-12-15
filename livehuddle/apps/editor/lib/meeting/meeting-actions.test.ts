// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StrictMode } from 'react';
import { renderHook } from '@testing-library/react';

const telemetry = vi.hoisted(() => ({
  track: vi.fn<(category: string, action: string, type?: string) => void>(),
}));
vi.mock('@/lib/telemetry', () => telemetry);

import { goToSpace, leftMeeting, startMeeting, switchToMeeting } from './meeting-actions';
import { meetingState, resetMeeting } from './meeting-store';
import { useMeetingOpensAs } from './useMeetingOpensAs';

afterEach(() => {
  resetMeeting();
  sessionStorage.clear();
  vi.clearAllMocks();
});

// docs/specs/012-collaboration/meetings.md "Switching", "Meeting groups", "Opens As".
describe('switching', () => {
  it("joins a Room's Meeting inside it, the tab's on the open floor, and goes back to the Space", () => {
    switchToMeeting('t1', { id: 'r1', name: 'Board Room' });
    expect(meetingState()).toEqual({ meetingId: 'room-r1', kind: 'room', name: 'Board Room' });
    switchToMeeting('t1', null);
    expect(meetingState()).toEqual({ meetingId: 'space', kind: 'space' });
    switchToMeeting('t1', { id: 'bad id', name: '' });
    expect(meetingState()?.meetingId).toBe('space');
    goToSpace('t1');
    expect(meetingState()).toBeNull();
    expect(leftMeeting('t1')).toBe(true);
    goToSpace('t1');
    expect(telemetry.track.mock.calls.map((c) => c[2])).toEqual([
      'MeetingSwitch',
      'MeetingSwitch',
      'MeetingSwitch',
      'SpaceSwitch',
    ]);
    // Switching again takes the mark off.
    switchToMeeting('t1', null);
    expect(leftMeeting('t1')).toBe(false);
  });
});

describe('useMeetingOpensAs', () => {
  it('opens a Meeting tab in its Meeting once a visit while walking, and leaves on leaving the mode', () => {
    const { rerender } = renderHook(
      (p: Parameters<typeof useMeetingOpensAs>[0]) => useMeetingOpensAs(p),
      {
        initialProps: { inMode: false, tabId: 't1', opensAs: 'meeting' as const },
      },
    );
    expect(meetingState()).toBeNull();
    rerender({ inMode: true, tabId: 't1', opensAs: 'meeting' });
    expect(meetingState()).toEqual({ meetingId: 'space', kind: 'space' });
    rerender({ inMode: false, tabId: 't1', opensAs: 'meeting' });
    expect(meetingState()).toBeNull();
    // Judged once a visit: walking again keeps you in the Space.
    rerender({ inMode: true, tabId: 't1', opensAs: 'meeting' });
    expect(meetingState()).toBeNull();
  });

  it('keeps a Space tab, and a tab you went to the Space from, in the Space', () => {
    sessionStorage.setItem('livehuddle:v1:left-meeting:t2', '1');
    const { rerender } = renderHook(
      (p: Parameters<typeof useMeetingOpensAs>[0]) => useMeetingOpensAs(p),
      {
        initialProps: { inMode: true, tabId: 't1', opensAs: 'space' as 'space' | 'meeting' },
      },
    );
    expect(meetingState()).toBeNull();
    rerender({ inMode: true, tabId: 't2', opensAs: 'meeting' });
    expect(meetingState()).toBeNull();
  });

  it('leaves the Meeting when the tab changes', () => {
    const { rerender } = renderHook(
      (p: Parameters<typeof useMeetingOpensAs>[0]) => useMeetingOpensAs(p),
      {
        initialProps: { inMode: true, tabId: 't1', opensAs: 'meeting' as 'space' | 'meeting' },
      },
    );
    expect(meetingState()).not.toBeNull();
    rerender({ inMode: true, tabId: 't3', opensAs: 'space' });
    expect(meetingState()).toBeNull();
  });

  it('opens the new tab’s Meeting when the tab changes to one that opens as a Meeting', () => {
    const { rerender } = renderHook(
      (p: Parameters<typeof useMeetingOpensAs>[0]) => useMeetingOpensAs(p),
      { initialProps: { inMode: true, tabId: 't1', opensAs: 'meeting' as 'space' | 'meeting' } },
    );
    expect(meetingState()?.meetingId).toBe('space');
    rerender({ inMode: true, tabId: 't4', opensAs: 'meeting' });
    expect(meetingState()).toEqual({ meetingId: 'space', kind: 'space' });
  });

  // QA 2026-12-15: /new?as=meeting started the Meeting before the canvas mounted, and Strict Mode's remount left it.
  it('keeps a Meeting started before mount through a remount, and leaves once the canvas is gone', async () => {
    startMeeting('t1');
    const { unmount } = renderHook(
      () => useMeetingOpensAs({ inMode: false, tabId: 't1', opensAs: 'meeting' }),
      { wrapper: StrictMode },
    );
    await Promise.resolve();
    expect(meetingState()).toEqual({ meetingId: 'space', kind: 'space' });
    unmount();
    await Promise.resolve();
    expect(meetingState()).toBeNull();
  });
});
