import { describe, expect, it } from 'vitest';
import {
  MEETING_ID_MAX,
  parseMeetingId,
  parseMeetingInvite,
  parseMeetingInviteAnswer,
  roomMeetingId,
  sideMeetingId,
  SPACE_MEETING_ID,
} from './meeting';

// docs/specs/012-collaboration/blueprints/meetings.md "Interfaces and contracts".
describe('meeting ids', () => {
  it('keeps letters, digits, _ and -, up to the cap', () => {
    expect(parseMeetingId(SPACE_MEETING_ID)).toBe('space');
    expect(parseMeetingId('room-abc_1')).toBe('room-abc_1');
    expect(parseMeetingId('x'.repeat(MEETING_ID_MAX))).toBe('x'.repeat(MEETING_ID_MAX));
  });

  it('reads anything else as no meeting', () => {
    for (const bad of [
      '',
      'x'.repeat(MEETING_ID_MAX + 1),
      'a b',
      'a/b',
      '<x>',
      3,
      null,
      undefined,
      {},
    ])
      expect(parseMeetingId(bad)).toBeNull();
  });

  it("names a Room's Meeting, and none for an id that cannot ride", () => {
    expect(roomMeetingId('el1')).toBe('room-el1');
    expect(roomMeetingId('bad id')).toBeNull();
  });

  it('makes a side meeting id of 16 base-36 digits', () => {
    const id = sideMeetingId(() => 0.5);
    expect(id).toBe(`side-${'i'.repeat(16)}`);
    expect(parseMeetingId(sideMeetingId())).not.toBeNull();
  });
});

describe('the invite ops', () => {
  const invite = { kind: 'meeting-invite', tabId: 't', targetId: 'p2', meetingId: 'side-abc' };
  it('parses an invite field by field', () => {
    expect(parseMeetingInvite({ ...invite, extra: 1 })).toEqual(invite);
    expect(parseMeetingInvite({ ...invite, kind: 'nudge' })).toBeNull();
    expect(parseMeetingInvite({ ...invite, targetId: '' })).toBeNull();
    expect(parseMeetingInvite({ ...invite, tabId: 'x'.repeat(65) })).toBeNull();
    expect(parseMeetingInvite({ ...invite, meetingId: 'a b' })).toBeNull();
    expect(parseMeetingInvite(null)).toBeNull();
  });

  it('parses an answer, join or decline only', () => {
    const answer = { ...invite, kind: 'meeting-invite-answer', answer: 'join' };
    expect(parseMeetingInviteAnswer(answer)).toEqual(answer);
    expect(parseMeetingInviteAnswer({ ...answer, answer: 'decline' })?.answer).toBe('decline');
    expect(parseMeetingInviteAnswer({ ...answer, answer: 'maybe' })).toBeNull();
    expect(parseMeetingInviteAnswer({ ...answer, meetingId: '' })).toBeNull();
    expect(parseMeetingInviteAnswer({ ...answer, targetId: 7 })).toBeNull();
    expect(parseMeetingInviteAnswer({ ...answer, kind: 'meeting-invite' })).toBeNull();
    expect(parseMeetingInviteAnswer(undefined)).toBeNull();
  });
});
