// What falls due in a person's file on a day of its own, with nobody opening it: an action passing its due day, the day
// before a catchup, a review's period ending, and longer than usual since the last catchup. Days are UTC's.
import {
  agreedIn,
  addDays,
  catchupStatus,
  dayOf,
  type PersonDetails,
  type PersonRecord,
  type ReviewStatus,
} from '@livepeople/people';

export type Moment = { day: string } & (
  | { what: 'action_overdue'; id: string; text: string; due: string }
  | { what: 'catchup_tomorrow'; id: string }
  | { what: 'review_ending'; id: string }
  | { what: 'nudge' }
);
export type Watched = {
  addedOn: string;
  details: Pick<PersonDetails, 'rhythm' | 'nudge' | 'planned'>;
  records: readonly { id: string; record: PersonRecord }[];
  reviews: readonly { id: string; status: ReviewStatus; content: { end: string } }[];
};

export function momentsAfter(
  { addedOn, details, records, reviews }: Watched,
  seen: string,
  today: string,
): Moment[] {
  const moments: Moment[] = [];
  const catchups: string[] = [];
  for (const { record } of records) {
    if (record.kind === 'catchup' && !record.draft) catchups.push(record.date);
    for (const { id, text, due, doneOn } of agreedIn(record))
      if (due && !doneOn)
        moments.push({ day: addDays(due, 1), what: 'action_overdue', id, text, due });
  }
  if (details.planned)
    moments.push({
      day: addDays(details.planned.date, -1),
      what: 'catchup_tomorrow',
      id: details.planned.date,
    });
  for (const { id, status, content } of reviews)
    if (status !== 'completed')
      moments.push({ day: addDays(content.end, 1), what: 'review_ending', id });
  const { nudgeOn } = catchupStatus({ ...details, addedOn, catchups, today });
  if (nudgeOn) moments.push({ day: nudgeOn, what: 'nudge' });
  return moments.filter((m) => m.day > seen).sort((a, b) => (a.day < b.day ? -1 : 1));
}

/** What tells one moment from another, so each starts a rule once. */
export const momentKey = (moment: Moment): string =>
  `${moment.what}:${'id' in moment ? moment.id : ''}:${moment.day}`;

/** Whether it was over already on `today`: a rule hears of a due day or a period's last day the day after, so for those
 *  today is too late. */
export const alreadyPast = ({ what, day }: Moment, today: string): boolean =>
  what === 'action_overdue' || what === 'review_ending' ? day <= today : day < today;

const MORNING_MS = 8 * 60 * 60 * 1000;
export const morningOf = (day: string): number => Date.parse(`${day}T00:00:00Z`) + MORNING_MS;
export const dayAt = (at: number): string => dayOf(at);
