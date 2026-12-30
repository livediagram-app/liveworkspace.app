// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StrictMode } from 'react';
import { renderHook } from '@testing-library/react';

const telemetry = vi.hoisted(() => ({
  track: vi.fn<(category: string, action: string, type?: string) => void>(),
}));
vi.mock('@/lib/telemetry', () => telemetry);

import { goToSpace, leftMeeting, startMeeting, switchToMeeting } from './meeting-actions';
import { pendingInvites, receiveMeetingOp, resetMeetingInvites } from './meeting-invites';
import { meetingState, resetMeeting } from './meeting-store';
import { useMeetingOpensAs } from './useMeetingOpensAs';
import { useOpenTabMeeting } from './useOpenTabMeeting';

afterEach(() => {
  resetMeetingInvites();
  resetMeeting();
  sessionStorage.clear();
  vi.clearAllMocks();
});

// docs/specs/012-collaboration/meetings.md "Switching", "Meeting groups", "Opens As".
describe('switching', () => {
  // Work Tracker 2073: the room behind a call is one Room, so its Meeting would have been another, with nobody in it.
  it('goes back to the same Meeting from inside a Room on a tab that opens as one', () => {
    startMeeting('t1');
    const call = meetingState()?.meetingId;
    goToSpace('t1');
    switchToMeeting('t1', { id: 'pod', name: 'Team Pod' }, 'meeting');
    expect(meetingState()).toEqual({ meetingId: call, kind: 'space' });
  });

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

describe('useOpenTabMeeting', () => {
  type P = Parameters<typeof useOpenTabMeeting>[0];
  const props = (over: Partial<P> = {}): P => ({
    enabled: true,
    loaded: true,
    tabId: 't1',
    opensAs: 'meeting',
    keptEditing: () => false,
    ...over,
  });

  // Work Tracker 1937: a call's new Meeting opened through its link, by its starter (in Edit) or a joiner (walking at
  // once), arrives as a placeholder; it is judged only once its content is here, then opens its Meeting in any mode.
  it('waits for the tab’s content, then opens its Meeting whatever mode you are in', () => {
    const { rerender } = renderHook((p: P) => useOpenTabMeeting(p), {
      initialProps: props({ loaded: false, opensAs: 'space' }),
    });
    expect(meetingState()).toBeNull();
    rerender(props());
    expect(meetingState()).toEqual({ meetingId: 'space', kind: 'space' });
    expect(telemetry.track).toHaveBeenCalledWith('Canvas', 'Used', 'MeetingSwitch');
  });

  it('judges a tab once a visit, and keeps a Space tab in the Space', () => {
    const { rerender } = renderHook((p: P) => useOpenTabMeeting(p), {
      initialProps: props({ opensAs: 'space' }),
    });
    expect(meetingState()).toBeNull();
    // Opens As turned to Meeting while you are there moves nobody.
    rerender(props());
    expect(meetingState()).toBeNull();
  });

  it('keeps you out after Go to Space or leaving the walk for Edit, and in an embed', () => {
    sessionStorage.setItem('livehuddle:v1:left-meeting:t2', '1');
    renderHook(() => useOpenTabMeeting(props({ tabId: 't2' })));
    expect(meetingState()).toBeNull();
    renderHook(() => useOpenTabMeeting(props({ tabId: 't3', keptEditing: (id) => id === 't3' })));
    expect(meetingState()).toBeNull();
    renderHook(() => useOpenTabMeeting(props({ tabId: 't4', enabled: false })));
    expect(meetingState()).toBeNull();
  });

  it('opens the next tab’s Meeting when you change to one that opens as a Meeting', () => {
    const { rerender } = renderHook((p: P) => useOpenTabMeeting(p), {
      initialProps: props({ opensAs: 'space' }),
    });
    expect(meetingState()).toBeNull();
    rerender(props({ tabId: 't5' }));
    expect(meetingState()?.meetingId).toBe('space');
  });

  it('counts nothing when a Meeting is already open', () => {
    startMeeting('t1');
    vi.clearAllMocks();
    renderHook(() => useOpenTabMeeting(props()));
    expect(telemetry.track).not.toHaveBeenCalled();
  });
});

describe('useMeetingOpensAs', () => {
  it('leaves the Meeting on leaving the walk, and when the tab changes', () => {
    startMeeting('t1');
    const { rerender } = renderHook(
      (p: Parameters<typeof useMeetingOpensAs>[0]) => useMeetingOpensAs(p),
      { initialProps: { inMode: true, tabId: 't1' } },
    );
    rerender({ inMode: false, tabId: 't1' });
    expect(meetingState()).toBeNull();
    startMeeting('t1');
    rerender({ inMode: true, tabId: 't1' });
    receiveMeetingOp('sam', {
      kind: 'meeting-invite',
      tabId: 't1',
      targetId: 'me',
      meetingId: 'side-a',
    });
    rerender({ inMode: true, tabId: 't3' });
    expect(meetingState()).toBeNull();
    // An invite is to a Meeting on the tab it came on.
    expect(pendingInvites().size).toBe(0);
  });

  // QA 2026-12-15: /new?as=meeting started the Meeting before the canvas mounted, and Strict Mode's remount left it.
  it('keeps a Meeting started before mount through a remount, and leaves once the canvas is gone', async () => {
    startMeeting('t1');
    const { unmount } = renderHook(() => useMeetingOpensAs({ inMode: false, tabId: 't1' }), {
      wrapper: StrictMode,
    });
    await Promise.resolve();
    expect(meetingState()).toEqual({ meetingId: 'space', kind: 'space' });
    unmount();
    await Promise.resolve();
    expect(meetingState()).toBeNull();
  });
});
