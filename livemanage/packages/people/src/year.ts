// What a year of someone's catchups says (livemanage/docs/specs/007-editor/year.md): the Timeline's banner, the Year tab
// and its three cards read it from here. It claims nothing the records don't show.
import { daysBetween } from './dates';
import { SENTIMENTS, themeCounts, finishedCatchups } from './records';
import type { Catchup, PersonRecord, Sentiment } from './records';

const GAP_WEEKS = 5;

export type YearSummary = {
  /** Oldest first. */
  catchups: Catchup[];
  /** The lowest one, where they weren't all the same. */
  lowest: Catchup | null;
  latest: Catchup | null;
  /** The longest time between two, from five weeks. */
  gap: { from: string; to: string; weeks: number } | null;
  /** The best quarter's first and last months, 1 to 12. */
  best: { from: number; to: number } | null;
  /** The lowest month, 1 to 12. */
  toughest: number | null;
  /** The commonest feeling, with a neighbour of it where that was common too, lowest first. */
  mostly: Sentiment[];
  themes: { theme: string; catchups: number }[];
};

type Felt = Catchup & { sentiment: Sentiment };
export const moodLevel = (sentiment: Sentiment): number => SENTIMENTS.indexOf(sentiment);
const monthOf = (day: string) => Number(day.slice(5, 7));

function averages(felt: readonly Felt[], bucket: (month: number) => number) {
  const sums = new Map<number, { sum: number; n: number }>();
  for (const { date, sentiment } of felt) {
    const key = bucket(monthOf(date));
    const held = sums.get(key) ?? { sum: 0, n: 0 };
    sums.set(key, { sum: held.sum + moodLevel(sentiment), n: held.n + 1 });
  }
  return [...sums].map(([key, { sum, n }]) => ({ key, average: sum / n }));
}

function mostlyOf(felt: readonly Felt[]): Sentiment[] {
  const counts = SENTIMENTS.map((s) => felt.filter((c) => c.sentiment === s).length);
  const most = Math.max(...counts);
  if (most === 0) return [];
  const top = counts.indexOf(most);
  const beside = [top - 1, top + 1]
    .filter((i) => (counts[i] ?? 0) * 2 >= most)
    .sort((a, b) => counts[b]! - counts[a]!)[0];
  return [top, ...(beside === undefined ? [] : [beside])]
    .sort((a, b) => a - b)
    .map((i) => SENTIMENTS[i]!);
}

export function yearOf(records: readonly PersonRecord[], year: number): YearSummary {
  const catchups = finishedCatchups(records)
    .filter((c) => c.date.startsWith(`${year}-`))
    .sort((a, b) => a.date.localeCompare(b.date, 'en-US'));
  const felt = catchups.filter((c): c is Felt => c.sentiment !== null);
  const levels = felt.map((c) => moodLevel(c.sentiment));
  const varied = new Set(levels).size > 1;

  let gap: YearSummary['gap'] = null;
  for (const [i, { date }] of catchups.slice(1).entries()) {
    const from = catchups[i]!.date;
    const weeks = Math.floor(daysBetween(from, date) / 7);
    if (weeks >= GAP_WEEKS && weeks > (gap?.weeks ?? 0)) gap = { from, to: date, weeks };
  }

  const quarters = averages(felt, (month) => Math.floor((month - 1) / 3));
  const months = averages(felt, (month) => month);
  const best = [...quarters].sort((a, b) => b.average - a.average || b.key - a.key)[0];
  const toughest = [...months].sort((a, b) => a.average - b.average || b.key - a.key)[0];
  return {
    catchups,
    lowest: varied ? felt[levels.lastIndexOf(Math.min(...levels))]! : null,
    latest: catchups.at(-1) ?? null,
    gap,
    best:
      varied && best && quarters.length > 1
        ? { from: best.key * 3 + 1, to: best.key * 3 + 3 }
        : null,
    toughest: varied && toughest && months.length > 1 ? toughest.key : null,
    mostly: mostlyOf(felt),
    themes: themeCounts(catchups),
  };
}

/** Every year with a record in it, and this one, newest first. */
export const yearsOf = (records: readonly { date: string }[], now: number): number[] =>
  [...new Set([now, ...records.map(({ date }) => Number(date.slice(0, 4)))])].sort((a, b) => b - a);
