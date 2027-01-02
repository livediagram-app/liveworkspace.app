import { yearOf } from '@livemanage/people';
import { describe, expect, it } from 'vitest';
import { catchup, entry, person, review } from './test-person';
import { inLanes, performanceMarks, yearCards, yearLine } from './year-words';

describe('the Year', () => {
  it('gives marks that would touch a line of their own', () => {
    const lanes = inLanes([{ x: 0.5 }, { x: 0.52 }, { x: 0.9 }], () => 100, 1000);
    expect(lanes.map((l) => l.lane)).toEqual([0, 1, 0]);
  });

  it('claims nothing the records don’t show', () => {
    expect(yearLine(yearOf([], 2026))).toBe('No catchups');
    expect(yearCards(yearOf([], 2026), 2026)).toEqual([]);
    // One feeling all year has no best quarter and no toughest month.
    const even = yearOf([catchup({ date: '2026-01-05' }), catchup({ date: '2026-08-05' })], 2026);
    expect(yearCards(even, 2026)).toEqual([]);
    expect(yearLine(even)).toBe('2 catchups, mostly good');
  });

  it('names the toughest month, the gap before it and how the next one felt', () => {
    const summary = yearOf(
      [
        catchup({ date: '2026-01-05', themes: ['Growth'] }),
        catchup({ date: '2026-01-19', themes: ['Growth', 'Pay'] }),
        catchup({ date: '2026-03-20', sentiment: 'rough' }),
        catchup({ date: '2026-04-02', sentiment: 'okay' }),
      ],
      2026,
    );
    const cards = Object.fromEntries(yearCards(summary, 2026).map((c) => [c.kind, c]));
    expect(cards['toughest']).toMatchObject({
      title: 'Toughest in March',
      text: 'The first catchup after 8 weeks apart. The one after, on 2 April, felt okay.',
    });
    expect(cards['themes']?.text).toBe('Growth in 2 catchups and Pay in 1.');
  });

  it('marks this year’s entries and completed reviews only', () => {
    const p = person([entry('2026-02-01', 'Good one'), entry('2025-02-01', 'Last year')], {
      reviews: [review('v', { title: 'Half' }), review('d', {}, 'draft')],
    });
    expect(performanceMarks(p, 2026).map((m) => m.words)).toEqual(['Good one', 'Half, 4 of 5']);
  });
});
