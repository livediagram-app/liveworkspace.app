import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  enterMeeting,
  leaveMeeting,
  meetingPage,
  meetingState,
  meetingViewOpen,
  onMeeting,
  onMeetingPage,
  resetMeeting,
  setMeetingPage,
} from './meeting-store';

afterEach(resetMeeting);

// docs/specs/012-collaboration/blueprints/meetings.md "The view".
describe('the meeting store', () => {
  it('enters, ignores the same id again, and leaves', () => {
    const told = vi.fn();
    onMeeting(told);
    expect(meetingState()).toBeNull();
    expect(meetingViewOpen()).toBe(false);
    enterMeeting('space', 'space');
    enterMeeting('space', 'space');
    expect(meetingState()).toEqual({ meetingId: 'space', kind: 'space' });
    expect(meetingViewOpen()).toBe(true);
    expect(told).toHaveBeenCalledTimes(1);
    enterMeeting('side-x', 'side');
    expect(meetingState()?.kind).toBe('side');
    leaveMeeting();
    leaveMeeting();
    expect(meetingState()).toBeNull();
    expect(told).toHaveBeenCalledTimes(3);
  });

  it('tells the call about a new page only when it changes, and clears it on leaving', () => {
    const told = vi.fn();
    onMeetingPage(told);
    enterMeeting('space', 'space');
    setMeetingPage(['a', 'b']);
    setMeetingPage(['a', 'b']);
    expect(told).toHaveBeenCalledTimes(1);
    expect(meetingPage()).toEqual(['a', 'b']);
    leaveMeeting();
    expect(meetingPage()).toEqual([]);
    expect(told).toHaveBeenCalledTimes(2);
  });
});
