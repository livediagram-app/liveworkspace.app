// The Meeting's words (docs/specs/012-collaboration/meetings.md): every line the view, the dock, the toasts and the
// badge say, in one place, each with a person's name tidied as the call's other notices tidy it.
import type { MeetingKind } from './meeting-store';

const nameOf = (name: string | null | undefined, fallback: string): string =>
  (name ?? '').replace(/\s+/g, ' ').trim() || fallback;

export const MEETING_NAME = 'Meeting';
export const SIDE_MEETING_NAME = 'Side Meeting';
export const SWITCH_TO_MEETING = 'Switch to Meeting';
export const INVITE_TO_MEETING = 'Invite to a Meeting';
export const GO_TO_SPACE = 'Go to Space';
export const LEAVE_MEETING = 'Leave Meeting';
export const IN_A_MEETING = 'In a Meeting';
export const CREATE_A_SPACE = 'Create a Space';
export const START_A_MEETING = 'Start a Meeting';

/** The Meeting view's title: the tab's Meeting, a Room's name, or a side meeting. */
export function meetingTitle(kind: MeetingKind, roomName: string | null): string {
  if (kind === 'side') return SIDE_MEETING_NAME;
  if (kind === 'room') return nameOf(roomName, MEETING_NAME);
  return MEETING_NAME;
}

/** How many are in it: "1 person", "3 people". */
export const peopleCount = (n: number): string => `${n} ${n === 1 ? 'person' : 'people'}`;

/** The leave button: Leave Meeting in a side meeting, Go to Space otherwise. */
export const leaveLabel = (kind: MeetingKind): string =>
  kind === 'side' ? LEAVE_MEETING : GO_TO_SPACE;

/** A list of names as a sentence: "Sam", "Sam and Alex", "Sam, Alex and Jo". */
export function namesList(names: readonly string[]): string {
  const clean = names.map((n) => nameOf(n, 'Someone'));
  if (clean.length <= 1) return clean[0] ?? '';
  return `${clean.slice(0, -1).join(', ')} and ${clean.at(-1)}`;
}

/** Under the inviter's tile while invites are out. */
export const waitingLine = (names: readonly string[]): string => `Waiting for ${namesList(names)}`;

export const inviteText = (name: string | null | undefined): string =>
  `${nameOf(name, 'Someone')} invites you to a meeting`;
export const joinedText = (name: string | null | undefined): string =>
  `${nameOf(name, 'Someone')} joined the meeting`;
export const declinedText = (name: string | null | undefined): string =>
  `${nameOf(name, 'Someone')} can't join right now`;

/** Your share stopped because someone else in the Meeting already shares. */
export const shareTakenNotice = (name: string | null | undefined): string =>
  `${nameOf(name, 'Someone')} is already sharing`;

/** The Share button while someone else in the Meeting shares. */
export const sharingLabel = (name: string | null | undefined): string =>
  `${nameOf(name, 'Someone')} is sharing`;

/** The badge's hover card. */
export const badgeLine = (name: string | null | undefined): string =>
  `${nameOf(name, 'Someone')} is in a meeting and can't hear the Space.`;

/** A tile's label for a screen reader: "Sam, speaking, microphone off". */
export function tileLabel(name: string, speaking: boolean, muted: boolean): string {
  const parts = [nameOf(name, 'Someone')];
  if (speaking) parts.push('speaking');
  if (muted) parts.push('microphone off');
  return parts.join(', ');
}
