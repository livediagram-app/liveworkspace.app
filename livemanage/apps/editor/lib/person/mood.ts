// The mood line: where each catchup sits along a year, and the curves drawn through them.
import { moodLevel, type Catchup, type Sentiment } from '@livemanage/people';

export type MoodPoint = {
  id: string;
  x: number;
  level: number;
  sentiment: Sentiment;
  date: string;
};

/** Months since year 0, a day counted as its share of its month, so every month is as wide as its label. */
function inMonths(day: string): number {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  return y * 12 + m - 1 + (d - 0.5) / new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** How far through its year a day is, from 0 to 1. */
export const alongYear = (day: string): number => (inMonths(day) % 12) / 12;

/** How far through the twelve months ending with this one a day is, or null outside them. */
export function alongTwelveMonths(day: string, today: string): number | null {
  const x = (inMonths(day) - Math.floor(inMonths(today)) + 11) / 12;
  return x < 0 || x > 1 ? null : x;
}

export function moodPoints(
  rows: readonly { id: string; record: Catchup }[],
  along: (day: string) => number | null,
): MoodPoint[] {
  return rows
    .flatMap(({ id, record: { sentiment, date } }) => {
      const x = along(date);
      return sentiment && x !== null
        ? [{ id, x, level: moodLevel(sentiment), sentiment, date }]
        : [];
    })
    .toSorted((a, b) => a.x - b.x);
}

/** Heights in the 176-tall banner; a taller chart scales them. */
const HEIGHTS = [140, 111.7, 68, 28.5, 12];
export const moodY = (level: number, height = 176) => ((HEIGHTS[level] ?? 68) * height) / 176;

/** A smooth line through the points from edge to edge, on a drawing 1000 wide. */
export function moodPath(
  points: readonly { x: number; level: number }[],
  {
    height = 176,
    drop = 0,
    flatten = 0,
  }: { height?: number; drop?: number; flatten?: number } = {},
): string {
  if (points.length === 0) return '';
  const middle = moodY(2, height);
  // Each line further down is a little flatter than the one above, which is what makes them read as one ribbon.
  const at = (level: number) => {
    const y = moodY(level, height);
    return (y + (middle - y) * flatten + drop).toFixed(1);
  };
  const [first, last] = [points[0]!, points.at(-1)!];
  let d = `M0 ${at(first.level)}L${(first.x * 1000).toFixed(1)} ${at(first.level)}`;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    const half = ((a.x + b.x) * 500).toFixed(1);
    d += `C${half} ${at(a.level)} ${half} ${at(b.level)} ${(b.x * 1000).toFixed(1)} ${at(b.level)}`;
  }
  return `${d}L1000 ${at(last.level)}`;
}
