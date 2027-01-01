import { describe, expect, it } from 'vitest';
import { newestReview, periodWords, pulledIn, reviewBefore, reviewText } from './review';
import { action, catchup, entry, person, review } from './test-person';

const NOTE = 'Finding the workload heavy';
const records = [
  catchup({
    date: '2026-02-01',
    sentiment: 'rough',
    parts: [{ id: 'p', heading: 'Work', text: NOTE, shared: false }],
    actions: [action('A', null, '2026-02-03'), action('B')],
  }),
  entry('2026-03-01', 'Led the launch'),
  entry('2026-03-02', 'Missed a handover', false),
  catchup({ date: '2026-04-01', draft: true }),
  catchup({ date: '2026-09-01' }),
];

describe('a review', () => {
  it('pulls in its period, both ends counted, without drafts', () => {
    const p = person(records);
    const got = pulledIn(p, { start: '2026-02-01', end: '2026-03-01' });
    expect(got).toMatchObject({ catchups: 1, performance: 1, actions: { done: 1, all: 2 } });
    expect(got.evidence.map((r) => r.id)).toEqual(['r2', 'r1']);
    expect(pulledIn(p, { start: '2026-03-15', end: '2026-05-01' }).evidence).toEqual([]);
  });

  it('exports what was written and pinned, never a catchup’s notes, its mood or what was not pinned', () => {
    const p = person(records);
    const text = reviewText(
      p,
      review('v', { title: 'First Half', strengths: 'Calm', pinned: ['r2', 'r1'] }),
    );
    expect(text).toContain('# First Half: Priya Nair');
    expect(text).toContain('**Rating:** 4 of 5, Strong');
    expect(text).toContain('Led the launch (good)');
    for (const words of [NOTE, 'rough', 'Missed a handover']) expect(text).not.toContain(words);
  });

  it('opens on the unfinished one, else the latest', () => {
    const [a, b] = [review('a', { end: '2025-12-31' }), review('b', {})];
    expect(newestReview([a, b])?.id).toBe('b');
    expect(newestReview([a, b, review('c', {}, 'draft')])?.id).toBe('c');
    expect(newestReview([])).toBeNull();
    expect(reviewBefore([a, b], b)?.id).toBe('a');
    expect(reviewBefore([a, b], a)).toBeNull();
  });

  it('says the year once when a period stays in it', () => {
    expect(periodWords({ start: '2026-01-01', end: '2026-06-30' })).toBe('1 Jan to 30 Jun 2026');
    expect(periodWords({ start: '2025-07-01', end: '2026-06-30' })).toBe(
      '1 Jul 2025 to 30 Jun 2026',
    );
  });
});
