// Catch Up's words (docs/specs/026-plan/catch-up.md "The summary line", "The groups"): the line over the groups, a
// row's note, who and when, and the name a screen reader hears for a row. A changed field reads as the card's Activity
// tab says it (activity-words.ts), so both tell one change alike.

import {
  catchUpCountWords,
  catchUpStartWords,
  dayLabel,
  type CatchUp,
  type CatchUpNote,
  type CatchUpRow,
} from '@liveplanner/items';
import { formatRelativeTimeCompact } from '@liveworkspace/ui/relative-time';
import {
  changeLine,
  lineText,
  type ActivityContext,
} from '@/components/plan/threads/activity-words';

const DAY_MS = 86_400_000;

/** The line over the groups: "Since Tuesday: 9 cards finished, …", "Nothing new since Tuesday.", a first visit's. */
export function catchUpLine(input: {
  catchUp: CatchUp;
  since: number;
  now: number;
  week: boolean;
  first: boolean;
  clamped: boolean;
}): string {
  const { catchUp, since, now, week, first, clamped } = input;
  const counts = catchUpCountWords(catchUp.counts);
  const start = first
    ? 'First visit on this device: the last 7 days'
    : week
      ? 'In the last 7 days'
      : clamped
        ? 'Since 30 days ago'
        : `Since ${catchUpStartWords(since, now)}`;
  if (catchUp.cards === 0 && !counts)
    return first || week
      ? `${start}: nothing new.`
      : `Nothing new ${start.charAt(0).toLowerCase()}${start.slice(1)}.`;
  // Cards changed but none finished, new, back or overdue: Other Changes and Discussed alone.
  const said = counts || `${catchUp.cards} ${catchUp.cards === 1 ? 'card' : 'cards'} changed`;
  return `${start}: ${said}`;
}

const statusWord = (ctx: ActivityContext, status: string | null | undefined) =>
  status ? (ctx.statusNames.get(status) ?? status) : 'No Status';

/** What a row says happened. */
export function noteWords(note: CatchUpNote, ctx: ActivityContext): string {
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
      return `Due ${dayLabel(new Date(note.day * DAY_MS).toISOString().slice(0, 10))}`;
    case 'comments':
      return note.count === 1 ? '1 comment' : `${note.count} comments`;
    case 'changed':
      return lineText(changeLine(ctx, note.change, {}));
  }
}

/** Who: one name, two joined, or "3 people". */
export function whoWords(who: readonly string[]): string {
  if (who.length === 0) return '';
  if (who.length === 1) return who[0]!;
  if (who.length === 2) return `${who[0]} and ${who[1]}`;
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

/** A row's accessible name: "WI-12 Fix sign-in, Moved to Done, by Sam, 2h ago". */
export function rowName(
  ref: string,
  title: string,
  row: CatchUpRow,
  note: string,
  now: number,
): string {
  const who = whoWords(row.who);
  return [
    `${ref} ${title || 'Untitled card'}`.trim(),
    note,
    who ? `by ${who}` : '',
    whenWords(row.at, now),
  ]
    .filter(Boolean)
    .join(', ');
}
