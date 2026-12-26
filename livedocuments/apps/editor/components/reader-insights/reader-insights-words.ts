// The panel's words and sums (docs/specs/012-collaboration/reader-insights.md "The tool"; blueprint RI18). Pure.
import type { ReaderPageInsight } from '@livedocuments/api-schema';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';
import { firstCharacter } from '@liveworkspace/model-core/text-cut';

/** "8s", "1m 12s", "12m", "1h 4m": a reader's time, never "0s" for something that counted. */
export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes < 10) return rest ? `${minutes}m ${rest}s` : `${minutes}m`;
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
}

const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;

/** The share of opens that reached the end, whole percent; 0 with none. */
export function endedPercent(opens: number, ended: number): number {
  return opens > 0 ? Math.round((ended / opens) * 100) : 0;
}

/** "23 opens, 14 people, 61% reached the end". */
export function insightsSentence(totals: { opens: number; people: number; ended: number }): string {
  return `${plural(totals.opens, 'open', 'opens')}, ${plural(totals.people, 'person', 'people')}, ${endedPercent(totals.opens, totals.ended)}% reached the end`;
}

/** "Slide" on a tab of slides, "Page" otherwise. */
export function pageNoun(kind: string | null | undefined): 'Slide' | 'Page' {
  return kind === 'slide' ? 'Slide' : 'Page';
}

/** How far a reader got on the tab: "Slide 7 of 12", "Finished" for the last, "Not this tab" for none of it. */
export function progressWords(
  reached: readonly string[],
  pageIds: readonly string[],
  noun: 'Slide' | 'Page',
): string {
  const seen = new Set(reached);
  let furthest = -1;
  pageIds.forEach((id, i) => {
    if (seen.has(id)) furthest = i;
  });
  if (furthest < 0) return 'Not on this tab';
  if (furthest === pageIds.length - 1) return 'Finished';
  return `${noun} ${furthest + 1} of ${pageIds.length}`;
}

/** Each page of the tab in order, with its reach (0 for a page nobody counted). */
export function pageRows(
  pageIds: readonly string[],
  pages: readonly ReaderPageInsight[],
): ReaderPageInsight[] {
  const byId = new Map(pages.map((p) => [p.page, p]));
  return pageIds.map((id) => byId.get(id) ?? { page: id, reached: 0, avgMs: 0 });
}

/** The page after the largest fall in reach from the page before it, at least two opens; null when none falls that
 *  far. Ties go to the first. */
export function biggestDropIndex(rows: readonly ReaderPageInsight[]): number | null {
  let best: number | null = null;
  let bestFall = 1;
  for (let i = 1; i < rows.length; i++) {
    const fall = rows[i - 1]!.reached - rows[i]!.reached;
    if (fall > bestFall) {
      bestFall = fall;
      best = i;
    }
  }
  return best;
}

/** "Just now", "5 minutes ago", "2 days ago", then a date. */
export function relativeTime(at: number, now: number, locale?: string): string {
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${plural(minutes, 'minute', 'minutes')} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${plural(hours, 'hour', 'hours')} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${plural(days, 'day', 'days')} ago`;
  return DAY_MONTH.format(at, locale);
}

/** "Plus 9 opens not named: guests, and readers who asked not to be tracked." */
export function othersWords(others: number): string {
  return `Plus ${plural(others, 'open', 'opens')} not named: guests, and readers who asked not to be tracked.`;
}

/** A person's initials for their avatar. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/u).filter(Boolean);
  const first = firstCharacter(parts[0] ?? '?');
  const last = parts.length > 1 ? firstCharacter(parts.at(-1)!) : '';
  return `${first}${last}`.toUpperCase();
}
