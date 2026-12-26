// The panel's words and sums (docs/specs/012-collaboration/reader-insights.md "The tool").
import { describe, expect, it } from 'vitest';
import {
  biggestDropIndex,
  endedPercent,
  formatDuration,
  initialsOf,
  insightsSentence,
  othersWords,
  pageNoun,
  pageRows,
  progressWords,
  relativeTime,
} from './reader-insights-words';

describe('Reader Insights words', () => {
  it('says the totals the card asks for', () => {
    expect(insightsSentence({ opens: 23, people: 14, ended: 14 })).toBe(
      '23 opens, 14 people, 61% reached the end',
    );
    expect(insightsSentence({ opens: 1, people: 1, ended: 0 })).toBe(
      '1 open, 1 person, 0% reached the end',
    );
    expect(endedPercent(0, 0)).toBe(0);
  });

  it('formats a reader’s time', () => {
    expect(formatDuration(8_000)).toBe('8s');
    expect(formatDuration(72_000)).toBe('1m 12s');
    expect(formatDuration(120_000)).toBe('2m');
    expect(formatDuration(12 * 60_000 + 5_000)).toBe('12m');
    expect(formatDuration(64 * 60_000)).toBe('1h 4m');
    expect(formatDuration(120 * 60_000)).toBe('2h');
    expect(formatDuration(-5)).toBe('0s');
  });

  it('says how far a reader got on the tab', () => {
    const ids = ['a', 'b', 'c'];
    expect(progressWords(['a', 'b'], ids, 'Slide')).toBe('Slide 2 of 3');
    expect(progressWords(['a', 'c'], ids, 'Page')).toBe('Finished');
    expect(progressWords(['x'], ids, 'Page')).toBe('Not on this tab');
    expect(pageNoun('slide')).toBe('Slide');
    expect(pageNoun('article')).toBe('Page');
    expect(pageNoun(null)).toBe('Page');
  });

  it('lays every page out in order and marks the biggest drop', () => {
    const rows = pageRows(
      ['a', 'b', 'c', 'd'],
      [
        { page: 'a', reached: 10, avgMs: 1000 },
        { page: 'b', reached: 9, avgMs: 1000 },
        { page: 'c', reached: 4, avgMs: 1000 },
      ],
    );
    expect(rows.map((r) => r.reached)).toEqual([10, 9, 4, 0]);
    expect(biggestDropIndex(rows)).toBe(2);
    expect(biggestDropIndex(rows.slice(2))).toBe(1);
    // A fall of one is no drop worth marking.
    expect(
      biggestDropIndex(
        pageRows(
          ['a', 'b'],
          [
            { page: 'a', reached: 2, avgMs: 0 },
            { page: 'b', reached: 1, avgMs: 0 },
          ],
        ),
      ),
    ).toBeNull();
  });

  it('says when, the link readers and initials', () => {
    const now = Date.UTC(2026, 11, 19, 12);
    expect(relativeTime(now - 10_000, now)).toBe('Just now');
    expect(relativeTime(now - 5 * 60_000, now)).toBe('5 minutes ago');
    expect(relativeTime(now - 60 * 60_000, now)).toBe('1 hour ago');
    expect(relativeTime(now - 2 * 86_400_000, now)).toBe('2 days ago');
    expect(relativeTime(now - 40 * 86_400_000, now, 'en-GB')).toBe('9 Nov');
    expect(relativeTime(now - 40 * 86_400_000, now, 'en-US')).toBe('Nov 9');
    expect(othersWords(9)).toBe(
      'Plus 9 opens not named: guests, and readers who asked not to be tracked.',
    );
    expect(othersWords(1)).toBe(
      'Plus 1 open not named: guests, and readers who asked not to be tracked.',
    );
    expect(initialsOf('Ada Lovelace')).toBe('AL');
    expect(initialsOf('ada')).toBe('A');
    expect(initialsOf(' ')).toBe('?');
  });
});
