import { newDetails } from '@livepeople/people';
import { describe, expect, it } from 'vitest';
import {
  actionRing,
  byMonth,
  drafts,
  dueWords,
  finished,
  gistOf,
  lastReview,
  nextCatchup,
  nextTitle,
  openActions,
} from './reading';
import { action, catchup, entry, person, review } from './test-person';

describe('what a page says about a person', () => {
  it('orders records by the day they are about, under their months', () => {
    const p = person([
      catchup({ date: '2026-05-02' }),
      entry('2026-06-01', 'A'),
      catchup({ date: '2026-06-09', draft: true }),
    ]);
    expect(byMonth(p.records).map((m) => [m.month, m.rows.map((r) => r.id)])).toEqual([
      ['2026-06', ['r3', 'r2']],
      ['2026-05', ['r1']],
    ]);
    expect(finished(p).map((r) => r.id)).toEqual(['r1']);
    expect(drafts(p).map((r) => r.id)).toEqual(['r3']);
  });

  it('puts the soonest action first, those with no day last, and leaves out what is done', () => {
    const p = person([
      catchup({
        actions: [
          action('Someday'),
          action('Later', '2026-07-01'),
          action('Done', '2026-06-01', '2026-06-02'),
        ],
      }),
      catchup({ date: '2026-06-12', actions: [action('Soon', '2026-06-20')] }),
    ]);
    expect(openActions(p).map((row) => row.action.text)).toEqual(['Soon', 'Later', 'Someday']);
    expect(actionRing(p, '2026-06-15')).toMatchObject({ done: 1, all: 4 });
  });

  it('says an action is overdue only from the day after it was due, and never once finished', () => {
    expect(dueWords('2026-06-10', '2026-06-01', '2026-06-10', null)).toMatchObject({ late: false });
    expect(dueWords('2026-06-10', '2026-06-01', '2026-06-11', null)).toEqual({
      late: true,
      due: 'Due 10 Jun, overdue',
      from: 'from 1 Jun',
    });
    expect(dueWords('2026-06-10', '2026-06-01', '2026-06-30', '2026-06-12').late).toBe(false);
  });

  it('takes the planned catchup over the one the rhythm makes due', () => {
    const p = person([catchup({ date: '2026-06-01' })]);
    expect(nextCatchup(p, '2026-06-05')).toMatchObject({ date: '2026-06-15', planned: false });
    const planned = { date: '2026-06-20', time: '10:30', minutes: 45 };
    const with_ = { ...p, details: { ...newDetails(), planned } };
    expect(nextCatchup(with_, '2026-06-05')).toEqual({ ...planned, planned: true });
    const free = { ...p, details: { ...newDetails(), rhythm: 'none' as const } };
    expect(nextCatchup(free, '2026-06-05')).toBeNull();
  });

  it.each([
    [{ date: '2026-06-10', time: '10:30', planned: true }, 'Catchup Today at 10:30'],
    [{ date: '2026-06-10', time: null, planned: false }, 'Catchup Due Today'],
    [{ date: '2026-06-03', time: null, planned: false }, 'Catchup Overdue Since 3 Jun'],
    [{ date: '2026-06-12', time: null, planned: false }, 'Catchup Due Friday 12 June'],
  ])('titles the next catchup %#', (next, words) => {
    expect(nextTitle(next, '2026-06-10')).toBe(words);
  });

  it('gives a catchup’s gist, cutting long notes short', () => {
    const part = (text: string) => ({ id: 'p', heading: 'Topic', text, shared: false });
    expect(gistOf(catchup({ headline: 'In short', parts: [part('Long')] }))).toBe('In short');
    expect(gistOf(catchup({ parts: [part(' '), part('Said')] }))).toBe('Topic');
    expect(gistOf(catchup({ parts: [part('x'.repeat(300))] }))).toHaveLength(158);
  });

  it('reads the last completed review on the scale it was rated on', () => {
    const p = person([], {
      reviews: [
        review('old', { end: '2025-12-31', rating: 2 }),
        review('new', { end: '2026-06-30', rating: 5 }),
        review('open', { end: '2026-12-31', rating: 1 }, 'in-progress'),
      ],
    });
    expect(lastReview(p)).toMatchObject({ review: { id: 'new' }, rating: 5, word: 'Outstanding' });
    expect(lastReview(person())).toBeNull();
  });
});
