// Catch Up's words (docs/specs/026-plan/catch-up.md "The layout"): the status line, a column's name and what it says to a
// screen reader, a row's note, who and when, and the name a screen reader hears for a row. A changed field reads as the
// card's Activity tab says it (activity-words.ts), so both tell one change alike.

import {
  catchUpStartWords,
  dayLabel,
  todayNumber,
  type CatchUp,
  type CatchUpColumn,
  type CatchUpGroupId,
  type CatchUpNote,
  type CatchUpPerson,
  type CatchUpRow,
  type CatchUpSpan,
} from '@liveplanner/items';
import { DAY_LONG_MONTH, TIME, WEEKDAY, dateFormat } from '@liveworkspace/ui/date-format';
import { formatRelativeTimeCompact } from '@liveworkspace/ui/relative-time';
import {
  changeLine,
  lineText,
  type ActivityContext,
} from '@/components/plan/threads/activity-words';

const DAY_MS = 86_400_000;
const HOUR_ALONE = dateFormat({ hour: 'numeric' });
const WEEKDAY_SHORT = dateFormat({ weekday: 'short' });

const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
export const cardsWords = (n: number) => many(n, 'card', 'cards');

// What happened to a lone card, in the status line.
const LONE: Readonly<Record<CatchUpGroupId, string>> = {
  overdue: 'now overdue',
  back: 'moved back',
  finished: 'finished',
  new: 'added',
  discussed: 'discussed',
  other: 'changed',
};

/** The status line: "28 cards changed since Monday", "1 card finished since 09:14", "Nothing new since Monday." */
export function catchUpLine(input: {
  catchUp: CatchUp;
  since: number;
  now: number;
  week: boolean;
  first: boolean;
  clamped: boolean;
}): string {
  const { catchUp, since, now, week, first, clamped } = input;
  const range =
    first || week
      ? 'in the last 7 days'
      : clamped
        ? 'in the last 30 days'
        : `since ${catchUpStartWords(since, now)}`;
  if (catchUp.cards === 0)
    return first ? `First visit on this device: nothing new ${range}.` : `Nothing new ${range}.`;
  if (first) return 'First visit on this device: the last 7 days';
  const only = catchUp.cards === 1 ? catchUp.groups[0] : undefined;
  if (!only) return `${cardsWords(catchUp.cards)} changed ${range}`;
  const what = only.rows[0]?.note.kind === 'flagged' ? 'flagged' : LONE[only.id];
  return `1 card ${what} ${range}`;
}

// An hour as a clock writes it alone: "06:00", or "6 AM" where the clock runs to 12.
function hourWords(at: number): string {
  const cycle = TIME.formatter().resolvedOptions().hourCycle;
  return cycle === 'h11' || cycle === 'h12' ? HOUR_ALONE.format(at) : TIME.format(at);
}

/** A column's name in its band: "Mon 16", "Today"; "06:00", "Now". */
export function columnName(span: CatchUpSpan): string {
  if (span.unit === 'hour') return span.last ? 'Now' : hourWords(span.start);
  if (span.last) return 'Today';
  return `${WEEKDAY_SHORT.format(span.start)} ${new Date(span.start).getDate()}`;
}

/** The same in full, over the chosen column's cards: "Tuesday 17 November", "Today"; "06:00 to 07:00", "Now". */
export function columnTitle(span: CatchUpSpan): string {
  if (span.last) return columnName(span);
  return span.unit === 'hour'
    ? `${hourWords(span.start)} to ${hourWords(span.end)}`
    : `${WEEKDAY.format(span.start)} ${DAY_LONG_MONTH.format(span.start)}`;
}

/** What a column says to a screen reader: "Tuesday 17 November: 6 moving along, 1 needing a look, 4 comments". */
export function columnLabel(column: CatchUpColumn): string {
  const day = `${WEEKDAY.format(column.start)} ${DAY_LONG_MONTH.format(column.start)}`;
  const title = column.last && column.unit === 'day' ? `Today, ${day}` : columnTitle(column);
  const parts = [
    column.above.length ? `${column.above.length} moving along` : '',
    column.below.length ? `${column.below.length} needing a look` : '',
    column.comments ? many(column.comments, 'comment', 'comments') : '',
  ].filter(Boolean);
  return `${title}: ${parts.join(', ') || 'nothing changed'}`;
}

const statusWord = (ctx: ActivityContext, status: string | null | undefined) =>
  status ? (ctx.statusNames.get(status) ?? status) : 'No Status';

/** What a row says happened. */
export function noteWords(note: CatchUpNote, ctx: ActivityContext, now: number): string {
  switch (note.kind) {
    case 'moved':
      return note.to && ctx.statusPhases.get(note.to) === 'done'
        ? `Moved to ${statusWord(ctx, note.to)}`
        : `${statusWord(ctx, note.from)} → ${statusWord(ctx, note.to)}`;
    case 'created':
      return note.status ? `New in ${statusWord(ctx, note.status)}` : 'New card';
    case 'flagged':
      return 'Flagged';
    case 'due':
      return `Due ${dayLabel(new Date(note.day * DAY_MS).toISOString().slice(0, 10))}, ${many(
        todayNumber(new Date(now)) - note.day,
        'day',
        'days',
      )} late`;
    case 'comments':
      return many(note.count, 'comment', 'comments');
    case 'changed':
      return lineText(changeLine(ctx, note.change, {}));
  }
}

/** Who: one name, two joined, or "3 people". */
export function whoWords(who: readonly CatchUpPerson[]): string {
  if (who.length === 0) return '';
  if (who.length === 1) return who[0]!.name;
  if (who.length === 2) return `${who[0]!.name} and ${who[1]!.name}`;
  return `${who.length} people`;
}

/** When: "2h ago" today, "Yesterday", else the day ("3 Dec"). */
export function whenWords(at: number, now: number): string {
  const d = new Date(at);
  const n = new Date(now);
  const days = Math.round(
    (new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime() -
      new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) /
      DAY_MS,
  );
  if (days <= 0) return formatRelativeTimeCompact(Math.max(0, now - at));
  if (days === 1) return 'Yesterday';
  return dayLabel(
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
  );
}

/** A row's second line, in parts: "HB-45", "Review → In Progress", "2h ago"; an overdue card's says how late instead. */
export function rowParts(ref: string, row: CatchUpRow, note: string, now: number): string[] {
  return [ref, note, row.note.kind === 'due' ? '' : whenWords(row.at, now)].filter(Boolean);
}

/** A row's accessible name: "WI-12 Fix sign-in, Moved to Done, by Sam, 2h ago". */
export function rowName(
  ref: string,
  title: string,
  row: CatchUpRow,
  note: string,
  now: number,
): string {
  const who = whoWords(row.who);
  const due = row.note.kind === 'due';
  return [
    `${ref} ${title || 'Untitled card'}`.trim(),
    note,
    who ? `${due ? 'assigned to' : 'by'} ${who}` : '',
    due ? '' : whenWords(row.at, now),
  ]
    .filter(Boolean)
    .join(', ');
}
