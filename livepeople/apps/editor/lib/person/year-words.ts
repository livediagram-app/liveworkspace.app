// The Year's marks and what its cards say. It claims only what the records show.
import {
  addDays,
  daysBetween,
  scaleOf,
  yearOf,
  type Catchup,
  type Sentiment,
  type YearSummary,
} from '@livepeople/people';
import type { PersonDTO } from '@livepeople/api-schema';
import { fullDay, longDay, monthName, plural } from './dates';
import { alongYear } from './mood';

/** Puts marks that would touch on lines of their own. `x` is 0 to 1 along a row `width` wide. */
export function inLanes<T extends { x: number }>(
  marks: readonly T[],
  sizeOf: (mark: T) => number,
  width: number,
): { mark: T; lane: number }[] {
  const ends: number[] = [];
  return marks
    .toSorted((a, b) => a.x - b.x)
    .map((mark) => {
      const half = sizeOf(mark) / 2;
      const middle = Math.min(Math.max(mark.x * width, half), width - half);
      const free = ends.findIndex((end) => end <= middle - half);
      const lane = free === -1 ? ends.length : free;
      ends[lane] = middle + half + 6;
      return { mark, lane };
    });
}

export const feelingWords = (mostly: readonly Sentiment[]): string =>
  mostly.toReversed().join(' or ');

export function yearLine({ catchups, mostly }: YearSummary): string {
  if (catchups.length === 0) return 'No catchups';
  const felt = mostly.length ? `, mostly ${feelingWords(mostly)}` : '';
  return `${plural(catchups.length, 'catchup')}${felt}`;
}

const monthDay = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}-01`;

export type YearCard = { kind: 'best' | 'toughest' | 'themes'; title: string; text: string };

function toughestText({ catchups, gap }: YearSummary, month: string): string {
  const felt = catchups.filter((c) => c.sentiment);
  const inMonth = felt.filter((c) => c.date.startsWith(month));
  const first = inMonth.find((c) => c.date === gap?.to);
  const last = inMonth.at(-1);
  const next = last && felt[felt.indexOf(last) + 1];
  const start = first
    ? `The first catchup after ${gap!.weeks} weeks apart.`
    : inMonth.length === 1
      ? `${fullDay(inMonth[0]!.date)} felt ${inMonth[0]!.sentiment}.`
      : `${inMonth.length} catchups, mostly ${feelingWords(yearOf(inMonth, Number(month.slice(0, 4))).mostly)}.`;
  return next ? `${start} The one after, on ${longDay(next.date)}, felt ${next.sentiment}.` : start;
}

export function yearCards(summary: YearSummary, year: number): YearCard[] {
  const { best, toughest, themes, catchups } = summary;
  const cards: YearCard[] = [];
  if (best) {
    const [from, to] = [best.from, best.to].map((m) => monthDay(year, m).slice(0, 7));
    const inIt = catchups.filter((c) => c.date.slice(0, 7) >= from! && c.date.slice(0, 7) <= to!);
    cards.push({
      kind: 'best',
      title: `Best From ${monthName(`${from}-01`)} to ${monthName(`${to}-01`)}`,
      text: `${yearLine(yearOf(inIt, year))}.`,
    });
  }
  if (toughest) {
    const month = monthDay(year, toughest);
    cards.push({
      kind: 'toughest',
      title: `Toughest in ${monthName(month)}`,
      text: toughestText(summary, month.slice(0, 7)),
    });
  }
  if (themes.length > 0) {
    const [first, ...rest] = themes.slice(0, 3);
    const said = [
      `${first!.theme} in ${plural(first!.catchups, 'catchup')}`,
      ...rest.map((t) => `${t.theme} in ${t.catchups}`),
    ];
    cards.push({
      kind: 'themes',
      title: 'Talked About Most',
      text: `${said.length > 1 ? `${said.slice(0, -1).join(', ')} and ${said.at(-1)}` : said[0]}.`,
    });
  }
  return cards;
}

/** Halfway through the longest gap, for its label. */
export const gapMiddle = ({ from, to }: { from: string; to: string }): number =>
  alongYear(addDays(from, Math.round(daysBetween(from, to) / 2)));

export type YearMark =
  | { id: string; x: number; kind: 'good' | 'bad'; words: string; date: string }
  | { id: string; x: number; kind: 'review'; words: string; date: string };

/** Performance entries and the reviews that ended this year. */
export function performanceMarks(person: PersonDTO, year: number): YearMark[] {
  const inYear = (day: string) => day.startsWith(`${year}-`);
  return [
    ...person.records.flatMap(({ id, record }): YearMark[] =>
      record.kind === 'performance' && inYear(record.date)
        ? [
            {
              id,
              x: alongYear(record.date),
              kind: record.good ? 'good' : 'bad',
              words: record.title,
              date: record.date,
            },
          ]
        : [],
    ),
    ...person.reviews
      .filter((review) => review.status === 'completed' && inYear(review.content.end))
      .map((review): YearMark => {
        const { title, end, rating } = review.content;
        const of = scaleOf(review, person.details.scale).length;
        return {
          id: review.id,
          x: alongYear(end),
          kind: 'review',
          words: `${title || 'Review'}, ${rating} of ${of}`,
          date: end,
        };
      }),
  ];
}

export const catchupsIn = (catchups: readonly Catchup[], month: string) =>
  catchups.filter((c) => c.date.startsWith(month));
