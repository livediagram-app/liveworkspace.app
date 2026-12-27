import type { CallSignal } from '@/lib/calls/call-config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const telemetry = vi.hoisted(() => ({
  track: vi.fn<(category: string, action: string, type?: string) => void>(),
}));
vi.mock('@/lib/telemetry', () => telemetry);

import {
  answerInvite,
  awaitingAnswers,
  MEETING_INVITE_TTL_MS,
  onMeetingAnswer,
  pendingInvites,
  receiveMeetingOp,
  resetMeetingInvites,
  sendInvites,
  stopAwaiting,
} from './meeting-invites';
import { enterMeeting, meetingState, resetMeeting } from './meeting-store';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  resetMeetingInvites();
  resetMeeting();
  vi.useRealTimers();
  vi.clearAllMocks();
});

// docs/specs/012-collaboration/meetings.md "Side meetings".
describe('sending invites', () => {
  it('starts a side meeting and invites each person into it, once each', () => {
    const send = vi.fn<(signal: CallSignal) => void>();
    const id = sendInvites(['sam', 'alex'], send);
    expect(id).toMatch(/^side-[a-z0-9]{16}$/);
    expect(meetingState()).toEqual({ meetingId: id, kind: 'side' });
    expect(send.mock.calls).toEqual([
      [{ kind: 'meeting-invite', targetId: 'sam', meetingId: id }],
      [{ kind: 'meeting-invite', targetId: 'alex', meetingId: id }],
    ]);
    expect([...awaitingAnswers()]).toEqual(['sam', 'alex']);
    expect(telemetry.track).toHaveBeenCalledExactlyOnceWith('Canvas', 'Used', 'MeetingInvite');
  });

  it('brings them into the Meeting you are already in', () => {
    enterMeeting('room-r1', 'room');
    const send = vi.fn<(signal: CallSignal) => void>();
    expect(sendInvites(['sam'], send)).toBe('room-r1');
    expect(meetingState()?.kind).toBe('room');
    expect(sendInvites([], send)).toBeNull();
  });

  it('stops waiting once an invite lapses, counted again from a second one', () => {
    sendInvites(['sam', 'alex'], vi.fn());
    vi.advanceTimersByTime(MEETING_INVITE_TTL_MS - 1);
    sendInvites(['alex'], vi.fn());
    vi.advanceTimersByTime(1);
    expect([...awaitingAnswers()]).toEqual(['alex']);
    vi.advanceTimersByTime(MEETING_INVITE_TTL_MS);
    expect(awaitingAnswers().size).toBe(0);
  });

  it('stops waiting on someone who answers, and on everyone on leaving', () => {
    const told = vi.fn();
    onMeetingAnswer(told);
    sendInvites(['sam', 'alex', 'jo'], vi.fn());
    const answer = {
      kind: 'meeting-invite-answer',
      tabId: 't',
      targetId: 'me',
      meetingId: 'side-a',
    };
    receiveMeetingOp('sam', { ...answer, answer: 'join' });
    receiveMeetingOp('alex', { ...answer, answer: 'decline' });
    receiveMeetingOp('jo', { ...answer, answer: 'maybe' });
    expect([...awaitingAnswers()]).toEqual(['jo']);
    expect(told.mock.calls).toEqual([
      [{ from: 'sam', answer: 'join' }],
      [{ from: 'alex', answer: 'decline' }],
    ]);
    stopAwaiting(['nobody']);
    expect(awaitingAnswers().size).toBe(1);
    stopAwaiting();
    expect(awaitingAnswers().size).toBe(0);
  });
});

describe('receiving an invite', () => {
  const invite = (meetingId: string) => ({
    kind: 'meeting-invite',
    tabId: 't',
    targetId: 'me',
    meetingId,
  });

  it('holds one per sender, a second replacing the first, and lets it lapse after a minute', () => {
    receiveMeetingOp('sam', invite('side-a'));
    receiveMeetingOp('sam', invite('side-b'));
    receiveMeetingOp('alex', { kind: 'meeting-invite', meetingId: 'bad id' });
    expect([...pendingInvites().values()].map((i) => i.meetingId)).toEqual(['side-b']);
    vi.advanceTimersByTime(MEETING_INVITE_TTL_MS - 1);
    expect(pendingInvites().size).toBe(1);
    vi.advanceTimersByTime(1);
    expect(pendingInvites().size).toBe(0);
  });

  it("joins the tab's own Meeting or a Room's as that Meeting, not as a side meeting", () => {
    receiveMeetingOp('sam', invite('space'));
    answerInvite(pendingInvites().get('sam')!, 'join', vi.fn<(signal: CallSignal) => void>());
    expect(meetingState()).toEqual({ meetingId: 'space', kind: 'space' });
    receiveMeetingOp('sam', invite('room-r1'));
    answerInvite(pendingInvites().get('sam')!, 'join', vi.fn<(signal: CallSignal) => void>());
    expect(meetingState()).toEqual({ meetingId: 'room-r1', kind: 'room' });
  });

  it('joins on Join and tells the inviter; Decline only tells them', () => {
    const send = vi.fn<(signal: CallSignal) => void>();
    receiveMeetingOp('sam', invite('side-a'));
    answerInvite(pendingInvites().get('sam')!, 'decline', send);
    expect(meetingState()).toBeNull();
    expect(pendingInvites().size).toBe(0);
    receiveMeetingOp('sam', invite('side-a'));
    answerInvite(pendingInvites().get('sam')!, 'join', send);
    expect(meetingState()).toEqual({ meetingId: 'side-a', kind: 'side' });
    expect(
      send.mock.calls.map(([s]) => (s.kind === 'meeting-invite-answer' ? s.answer : null)),
    ).toEqual(['decline', 'join']);
    expect(send.mock.calls[1]![0]).toEqual({
      kind: 'meeting-invite-answer',
      targetId: 'sam',
      meetingId: 'side-a',
      answer: 'join',
    });
    expect(telemetry.track.mock.calls.map((c) => c[2])).toEqual([
      'MeetingInviteDecline',
      'MeetingInviteJoin',
    ]);
  });
});
