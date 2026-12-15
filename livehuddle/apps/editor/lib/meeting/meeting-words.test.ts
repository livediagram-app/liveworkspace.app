import { describe, expect, it } from 'vitest';
import {
  badgeLine,
  declinedText,
  inviteText,
  joinedText,
  leaveLabel,
  meetingTitle,
  namesList,
  peopleCount,
  shareTakenNotice,
  sharingLabel,
  tileLabel,
  waitingLine,
} from './meeting-words';

// docs/specs/012-collaboration/meetings.md: the words, as the spec writes them.
describe('the Meeting words', () => {
  it('names the Meeting by how you came in', () => {
    expect(meetingTitle('space', null)).toBe('Meeting');
    expect(meetingTitle('room', '  Board   Room ')).toBe('Board Room');
    expect(meetingTitle('room', '')).toBe('Meeting');
    expect(meetingTitle('side', 'Kitchen')).toBe('Side Meeting');
    expect(leaveLabel('side')).toBe('Leave Meeting');
    expect(leaveLabel('room')).toBe('Go to Space');
  });

  it('counts and lists people', () => {
    expect(peopleCount(1)).toBe('1 person');
    expect(peopleCount(3)).toBe('3 people');
    expect(namesList([])).toBe('');
    expect(namesList(['Sam'])).toBe('Sam');
    expect(waitingLine(['Sam', 'Alex'])).toBe('Waiting for Sam and Alex');
    expect(namesList(['Sam', 'Alex', ' '])).toBe('Sam, Alex and Someone');
  });

  it('says the invites, answers, the one screen and the badge', () => {
    expect(inviteText('Sam')).toBe('Sam invites you to a meeting');
    expect(joinedText('Sam')).toBe('Sam joined the meeting');
    expect(declinedText(null)).toBe("Someone can't join right now");
    expect(shareTakenNotice('Sam')).toBe('Sam is already sharing');
    expect(sharingLabel('Sam')).toBe('Sam is sharing');
    expect(badgeLine('Sam')).toBe("Sam is in a meeting and can't hear the Space.");
    expect(tileLabel('Sam', true, true)).toBe('Sam, speaking, microphone off');
    expect(tileLabel('Sam', false, false)).toBe('Sam');
  });
});
