// Meetings (docs/specs/012-collaboration/meetings.md "The wire"): a walker's meeting id, which rides their `avatar`
// packet, and the two invite ops of a side meeting, each ADDRESSED to one person as a nudge is. Presence only: never
// ordered, logged or replayed, never touching the document.
import { PRESENCE_ID_MAX } from './call-hand';

const TAB_ID_MAX = 64;

/** The longest meeting id: `room-` and a 64 character element id fit. */
export const MEETING_ID_MAX = 80;

/** The tab's own Meeting: where Opens As, Start a Meeting and a switch on the open floor go. */
export const SPACE_MEETING_ID = 'space';

/** One invite per sender and invitee this often: the room drops the rest. */
export const MEETING_INVITE_THROTTLE_MS = 5_000;

// Letters, digits, `_` and `-`: element ids and the random side meeting ids are all of these.
const MEETING_ID_RE = /^[A-Za-z0-9_-]+$/;

/** A meeting id from the wire, or null for none or anything malformed. */
export function parseMeetingId(value: unknown): string | null {
  return typeof value === 'string' &&
    value.length > 0 &&
    value.length <= MEETING_ID_MAX &&
    MEETING_ID_RE.test(value)
    ? value
    : null;
}

/** A Room's Meeting, for those who switch inside it; null for a room id no meeting id can carry. */
export function roomMeetingId(roomId: string): string | null {
  return parseMeetingId(`room-${roomId}`);
}

/** A new side meeting's id: `side-` and 16 random base-36 digits. */
export function sideMeetingId(random: () => number = Math.random): string {
  let id = 'side-';
  for (let i = 0; i < 16; i++) id += Math.floor(random() * 36).toString(36);
  return id;
}

export type MeetingInviteOp = {
  kind: 'meeting-invite';
  tabId: string;
  targetId: string;
  meetingId: string;
};

export type MeetingInviteAnswer = 'join' | 'decline';
export type MeetingInviteAnswerOp = {
  kind: 'meeting-invite-answer';
  tabId: string;
  targetId: string;
  meetingId: string;
  answer: MeetingInviteAnswer;
};

const isField = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= max;

/** A `meeting-invite` as sent, or null. */
export function parseMeetingInvite(op: unknown): MeetingInviteOp | null {
  const o = op as Partial<Record<keyof MeetingInviteOp, unknown>> | null;
  if (!o || o.kind !== 'meeting-invite') return null;
  const meetingId = parseMeetingId(o.meetingId);
  if (!isField(o.tabId, TAB_ID_MAX) || !isField(o.targetId, PRESENCE_ID_MAX) || !meetingId)
    return null;
  return { kind: 'meeting-invite', tabId: o.tabId, targetId: o.targetId, meetingId };
}

/** A `meeting-invite-answer` as sent, or null. */
export function parseMeetingInviteAnswer(op: unknown): MeetingInviteAnswerOp | null {
  const o = op as Partial<Record<keyof MeetingInviteAnswerOp, unknown>> | null;
  if (!o || o.kind !== 'meeting-invite-answer') return null;
  const meetingId = parseMeetingId(o.meetingId);
  if (!isField(o.tabId, TAB_ID_MAX) || !isField(o.targetId, PRESENCE_ID_MAX) || !meetingId)
    return null;
  if (o.answer !== 'join' && o.answer !== 'decline') return null;
  return {
    kind: 'meeting-invite-answer',
    tabId: o.tabId,
    targetId: o.targetId,
    meetingId,
    answer: o.answer,
  };
}
