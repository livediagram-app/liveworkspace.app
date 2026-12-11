// Insights' writing in words (insights.md "Edits Over 14 Days", "Top Contributors and Pages With One Writer"; Work
// Tracker 1699, 1700).
import { describe, expect, it } from 'vitest';
import { ACTIVITY_ROWS_MAX } from '@liveknowledge/api-schema';
import {
  EDITS_KEPT_SENTENCE,
  agoText,
  editedAgoText,
  editsCountWords,
  editsFigures,
  editsSentence,
  editsSparkLabel,
  lastEditText,
  pagesText,
  shortDay,
  writerName,
  writerSpoken,
} from './writing-words';

const days = (pairs: [number, number][]) =>
  pairs.map(([people, agents], at) => ({
    day: `2026-12-${String(at + 1).padStart(2, '0')}`,
    people,
    agents,
  }));
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

describe('Edits Over 14 Days', () => {
  it('sums the days, people and agents apart, with the agents’ share', () => {
    const figures = editsFigures({
      days: days([
        [6, 2],
        [0, 0],
        [72, 46],
      ]),
    });
    expect(figures).toMatchObject({ people: 78, agents: 48, total: 126, share: 38 });
    expect(editsCountWords(figures)).toBe('edits in 3 days');
    expect(editsSentence(figures)).toBe('Agents made 48 of the 126 edits.');
    expect(editsSparkLabel(figures)).toBe(
      'Edits by day over the last 3 days: 78 by people, 48 by agents.',
    );
  });

  it('says one edit by who made it, and none', () => {
    const person = editsFigures({ days: days([[1, 0]]) });
    expect(editsCountWords(person)).toBe('edit in 1 days');
    expect(editsSentence(person)).toBe('One page saved by a person.');
    expect(editsSentence(editsFigures({ days: days([[0, 1]]) }))).toBe(
      'One page written by an agent.',
    );
    expect(editsFigures({ days: days([[0, 0]]) })).toMatchObject({ total: 0, share: 0 });
  });

  it('draws only the days kept when the log holds fewer, and says why', () => {
    const figures = editsFigures({
      days: days([
        [9, 9],
        [1, 0],
        [2, 1],
        [3, 3],
      ]),
      keptSince: '2026-12-03',
    });
    expect(figures.days.map((d) => d.day)).toEqual(['2026-12-03', '2026-12-04']);
    expect(figures.total).toBe(9);
    expect(editsCountWords(figures)).toBe('edits since 3 Dec');
    expect(editsSentence(figures)).toBe(EDITS_KEPT_SENTENCE);
    expect(EDITS_KEPT_SENTENCE).toContain(ACTIVITY_ROWS_MAX.toLocaleString('en'));
    expect(editsSparkLabel(figures)).toBe('Edits by day since 3 Dec: 5 by people, 4 by agents.');
    expect(editsCountWords(editsFigures({ days: days([[1, 0]]), keptSince: '2026-12-01' }))).toBe(
      'edit since 1 Dec',
    );
    expect(shortDay('2026-01-31')).toBe('31 Jan');
  });
});

describe('writers', () => {
  it('names a person, an agent for its person, and one with no name kept', () => {
    expect(writerName({ person: { name: 'Priya Raman' }, pages: 2, lastAt: 0 })).toEqual({
      strong: 'Priya Raman',
      quiet: '',
    });
    expect(
      writerName({ agent: 'Claude Code', person: { name: 'Priya Raman' }, pages: 2, lastAt: 0 }),
    ).toEqual({ strong: 'Claude Code', quiet: ' for Priya Raman' });
    expect(writerName({ agent: 'Cursor', pages: 1, lastAt: 0 })).toEqual({
      strong: 'Cursor',
      quiet: '',
    });
    expect(writerName({ agent: '', pages: 1, lastAt: 0 }).strong).toBe('Agent');
    expect(writerName({ pages: 1, lastAt: 0 })).toEqual({ strong: 'Former Member', quiet: '' });
    expect(writerSpoken({ person: { name: 'Priya Raman' }, pages: 24, lastAt: 0 }, 2 * HOUR)).toBe(
      'Priya Raman, 24 pages, last edit 2 hours ago',
    );
    expect([pagesText(1), pagesText(1284)]).toEqual(['1 page', '1,284 pages']);
  });

  it('says how long ago as a person would', () => {
    const at = (ms: number) => agoText(0, ms);
    expect(
      [0, HOUR, 5 * HOUR, DAY, 3 * DAY, 8 * DAY, 20 * DAY, 150 * DAY, 800 * DAY].map(at),
    ).toEqual([
      'just now',
      '1 hour ago',
      '5 hours ago',
      'yesterday',
      '3 days ago',
      'last week',
      '2 weeks ago',
      '5 months ago',
      '2 years ago',
    ]);
    expect(lastEditText(0, 2 * HOUR)).toBe('Last edit 2 hours ago');
    expect(editedAgoText(0, 240 * DAY)).toBe('Edited 8 months ago');
    // A clock behind the write reads as now.
    expect(agoText(10, 0)).toBe('just now');
  });
});
