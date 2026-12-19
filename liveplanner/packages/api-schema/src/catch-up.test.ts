import { describe, expect, it } from 'vitest';
import { readCatchUpSummaryRequest } from './catch-up';

// The summary request's reader (docs/specs/026-plan/catch-up.md "AI summary"): counts and card ids alone.
const counts = { finished: 1, new: 2, back: 0, overdue: 0, comments: 3 };

describe('readCatchUpSummaryRequest', () => {
  it('reads a whole request', () => {
    expect(
      readCatchUpSummaryRequest({
        counts,
        cards: [{ id: 'a', group: 'finished' }],
        teamId: 't1',
        ai: 'built-in',
      }),
    ).toEqual({ counts, cards: [{ id: 'a', group: 'finished' }], teamId: 't1', ai: 'built-in' });
    expect(readCatchUpSummaryRequest({ counts, cards: [] })).toEqual({ counts, cards: [] });
  });
  it.each([
    null,
    [],
    'x',
    { cards: [] },
    { counts: [], cards: [] },
    { counts: { ...counts, new: -1 }, cards: [] },
    { counts: { ...counts, comments: 1.5 }, cards: [] },
    { counts, cards: 'a' },
    { counts, cards: Array.from({ length: 13 }, (_, i) => ({ id: `c${i}`, group: 'new' })) },
    { counts, cards: [null] },
    { counts, cards: [{ id: '', group: 'new' }] },
    { counts, cards: [{ id: 'a', group: 'later' }] },
    { counts, cards: [], teamId: 5 },
    { counts, cards: [], ai: 'mine' },
  ])('refuses %j', (body) => {
    expect(readCatchUpSummaryRequest(body)).toBeNull();
  });
});
