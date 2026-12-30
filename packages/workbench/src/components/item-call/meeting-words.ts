// How Meetings words a meeting (liveworkspace/docs/specs/004-index/item-calls.md "Meetings"): its day heading, its
// time, how long it ran, who came and how long a live one has been on. Pure, so the screen and its tests share them.
import type { ItemMeeting } from '@liveworkspace/index-client';

const MINUTE = 60_000;

const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

// The calendar day before `now`'s, never 24 hours back: a day a clock change shortens is 23 hours long.
function dayBefore(now: number): number {
  const d = new Date(now);
  d.setDate(d.getDate() - 1);
  return d.getTime();
}

/** "14:05" or "2:05 PM", in the reader's own clock: no leading zero on a 12-hour clock. */
export function meetingTime(at: number): string {
  return new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** The day a meeting is grouped under: "Today", "Yesterday" or "Mon 8 Dec". */
export function meetingDay(at: number, now = Date.now()): string {
  if (sameDay(at, now)) return 'Today';
  if (sameDay(at, dayBefore(now))) return 'Yesterday';
  return new Date(at).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/** "Today, 14:05", "Yesterday, 09:30" or "Mon 17 Nov, 16:00": a meeting's own heading. */
export function meetingWhen(at: number, now = Date.now()): string {
  return `${meetingDay(at, now)}, ${meetingTime(at)}`;
}

/** "12 min", "1 hr 5 min"; null while it runs. */
export function meetingLength(m: Pick<ItemMeeting, 'startedAt' | 'endedAt'>): string | null {
  if (m.endedAt === null) return null;
  return minutesWords(m.endedAt - m.startedAt);
}

/** How long a live call has been on: "12 min". */
export function liveFor(startedAt: number, now = Date.now()): string {
  return minutesWords(now - startedAt);
}

function minutesWords(ms: number): string {
  const mins = Math.max(1, Math.round(ms / MINUTE));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rest = mins % 60;
  return rest ? `${hrs} hr ${rest} min` : `${hrs} hr`;
}

/** "Ada, Ben and 3 more", or "Nobody joined". */
export function meetingWho(names: readonly string[]): string {
  if (names.length === 0) return 'Nobody joined';
  const shown = names.slice(0, 3);
  const more = names.length - shown.length;
  if (more > 0) return `${shown.join(', ')} and ${more} more`;
  if (shown.length === 1) return shown[0]!;
  return `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`;
}

/** "1 person", "4 people". */
export const peopleWords = (n: number): string => `${n} ${n === 1 ? 'person' : 'people'}`;

/** What Delete Meeting asks (item-calls.md "Deleting a meeting"): what goes for everyone, its Space too when that was
 *  made for it, and what stays. The question first, as ConfirmPopover splits it. A page or plan is said whether or not
 *  this reader can see one, so the question never tells them of one they can't open. */
export function deleteMeetingQuestion(m: Pick<ItemMeeting, 'spaceGoes'>, noun: string): string {
  return [
    'Delete this meeting?',
    `Its time, length and who came are deleted for everyone who can open this ${noun}. This can’t be undone.`,
    ...(m.spaceGoes ? ['The Space made for it goes to the Trash.'] : []),
    'Any summary page or plan it saved stays.',
  ].join(' ');
}

export type MeetingDayGroup = { day: string; meetings: ItemMeeting[] };

/** The meetings under their days, in the order given (newest first). */
export function groupByDay(meetings: readonly ItemMeeting[], now = Date.now()): MeetingDayGroup[] {
  const groups: MeetingDayGroup[] = [];
  for (const m of meetings) {
    const day = meetingDay(m.startedAt, now);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.meetings.push(m);
    else groups.push({ day, meetings: [m] });
  }
  return groups;
}
