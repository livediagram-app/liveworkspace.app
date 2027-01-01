// What a page says about a person, worked out from their file. Nothing here draws.
import type { PersonDTO, RecordDTO } from '@livepeople/api-schema';
import {
  actionsOf,
  addMonths,
  byNewest,
  catchupStatus,
  dayOf,
  isOverdue,
  scaleOf,
  type ActionRow,
  type Catchup,
  type Performance,
  type Rhythm,
} from '@livepeople/people';
import { fullDay, monthName, plural, shortDay } from './dates';

export type Row<R = RecordDTO['record']> = Omit<RecordDTO, 'record'> & { record: R };

export const rowsOf = <K extends RecordDTO['record']['kind']>(
  person: PersonDTO,
  kind: K,
): Row<Extract<RecordDTO['record'], { kind: K }>>[] =>
  newest(person.records).filter(
    (row): row is Row<Extract<RecordDTO['record'], { kind: K }>> => row.record.kind === kind,
  );

/** By the day it is about, then by when it was written down. */
/** Who added a record, where it wasn't the reader: an assistant, or another person. One that has been offline, or came
 *  from a file, says only a name. */
export const addedByAnother = (
  { mine, addedBy: { agent, name } }: Pick<RecordDTO, 'mine' | 'addedBy'>,
  reader: string,
): string | null => agent ?? (mine || name === reader ? null : name || null);

export const newest = (rows: readonly RecordDTO[]): RecordDTO[] =>
  byNewest(rows.map((row) => ({ row, date: row.record.date, addedAt: row.addedAt }))).map(
    ({ row }) => row,
  );

export const finished = (person: PersonDTO): Row<Catchup>[] =>
  rowsOf(person, 'catchup').filter((row) => !row.record.draft);
export const drafts = (person: PersonDTO): Row<Catchup>[] =>
  rowsOf(person, 'catchup').filter((row) => row.record.draft);
export const performance = (person: PersonDTO): Row<Performance>[] => rowsOf(person, 'performance');

/** Open first and soonest due first; an action with no day comes after those with one. */
export function openActions(person: PersonDTO): ActionRow[] {
  return actionsOf(person.records)
    .filter(({ action }) => action.doneOn === null)
    .toSorted((a, b) => (a.action.due ?? '9999').localeCompare(b.action.due ?? '9999', 'en-US'));
}

/** How many of the last six months' actions are finished, for the ring. */
export function actionRing(person: PersonDTO, today: string) {
  const since = `${addMonths(today, -5).slice(0, 7)}-01`;
  const recent = actionsOf(person.records).filter(({ from }) => from >= since);
  const done = recent.filter(({ action }) => action.doneOn !== null).length;
  return { done, all: recent.length, since: monthName(since) };
}

export function dueWords(due: string | null, from: string, today: string, done: string | null) {
  const late = isOverdue({ due, doneOn: done }, today);
  return {
    late,
    due: done
      ? `Finished ${shortDay(done)}`
      : due
        ? `Due ${shortDay(due)}${late ? ', overdue' : ''}`
        : 'No date',
    from: `from ${shortDay(from)}`,
  };
}

/** The next catchup: the one planned, or the day the rhythm makes it due. Null when neither says. */
export function nextCatchup(person: PersonDTO, today: string) {
  const { details } = person;
  if (details.planned) return { ...details.planned, planned: true };
  const { due } = catchupStatus({
    rhythm: details.rhythm,
    nudge: details.nudge,
    addedOn: dayOf(person.createdAt),
    catchups: finished(person).map((row) => row.record.date),
    today,
  });
  return due ? { date: due, planned: false } : null;
}

/** "Catchup Today", "Catchup Due Thursday 14 January", "Catchup Overdue Since 3 December". */
export function nextTitle(next: { date: string; planned: boolean }, today: string): string {
  if (next.date === today) return next.planned ? 'Catchup Today' : 'Catchup Due Today';
  if (next.date < today) return `Catchup Overdue Since ${shortDay(next.date)}`;
  return next.planned ? `Catchup ${fullDay(next.date)}` : `Catchup Due ${fullDay(next.date)}`;
}

/** One line about a catchup: its headline, or how its first notes begin. */
export function gistOf({ headline, parts }: Catchup): string {
  if (headline) return headline;
  const text = parts.map((p) => p.text.trim() || p.heading).find(Boolean) ?? '';
  return text.length > 160 ? `${text.slice(0, 157).trimEnd()}…` : text;
}

/** Records under the month they are dated in, newest month first. */
export function byMonth(rows: readonly RecordDTO[]) {
  const months: { month: string; rows: RecordDTO[] }[] = [];
  for (const row of newest(rows)) {
    const month = row.record.date.slice(0, 7);
    const last = months.at(-1);
    if (last?.month === month) last.rows.push(row);
    else months.push({ month, rows: [row] });
  }
  return months;
}

/** The last completed review, on the scale it was rated on. */
export function lastReview(person: PersonDTO) {
  const review = person.reviews
    .filter((r) => r.status === 'completed' && r.content.rating !== null)
    .toSorted((a, b) => b.content.end.localeCompare(a.content.end, 'en-US'))[0];
  if (!review) return null;
  const scale = scaleOf(review, person.details.scale);
  const rating = review.content.rating!;
  return { review, scale, rating, word: scale[rating - 1] ?? '' };
}

export const recordsWords = (n: number) => plural(n, 'record');

/** The same, short enough for a button. */
export const RHYTHM_OPTIONS: readonly { value: Rhythm; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'fortnightly', label: 'Fortnightly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'none', label: 'None' },
];

export const RHYTHM_WORDS = {
  none: 'No set rhythm',
  weekly: 'Every week',
  fortnightly: 'Every 2 weeks',
  monthly: 'Every month',
} as const;
