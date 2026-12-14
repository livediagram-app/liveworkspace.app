// The average health in words (docs/specs/030-knowledgebase/insights.md "Knowledge Health", Work Tracker 1694).
import { describe, expect, it } from 'vitest';
import {
  averageHealthOf,
  averageHealthSpoken,
  verifiedLine,
  verifiedShareOf,
} from './health-words';
import { verifiedParts } from './tile-visuals';

const health = (over = {}) => ({
  verified: 2,
  reviewDue: 1,
  neverVerified: 0,
  total: 3,
  average: 71,
  ...over,
});

describe('the average health', () => {
  it('takes its word from the same lines a page’s score does', () => {
    expect(averageHealthOf(health())).toEqual({ average: 71, label: 'fair' });
    expect(averageHealthOf(health({ average: 75 }))!.label).toBe('healthy');
    expect(averageHealthOf(health({ average: 44 }))!.label).toBe('needs-work');
  });

  it('has none with no pages, or from an older api, never 0', () => {
    expect(averageHealthOf(health({ total: 0, average: undefined }))).toBeNull();
    expect(averageHealthOf(health({ average: undefined }))).toBeNull();
    expect(averageHealthSpoken(null)).toBe('No pages yet.');
    expect(averageHealthSpoken({ average: 71, label: 'fair' })).toBe(
      'Average health 71 of 100, Fair.',
    );
  });

  it('says pages verified second, rounded down, with none at no pages', () => {
    const h = health({ verified: 199, reviewDue: 0, neverVerified: 1, total: 200 });
    expect(verifiedShareOf(h)).toBe(99);
    expect(verifiedLine(h, verifiedParts(h))).toBe('99% of pages verified: 199 verified, 1 never');
    const none = health({ verified: 0, reviewDue: 0, neverVerified: 0, total: 0 });
    expect(verifiedShareOf(none)).toBeNull();
    expect(verifiedLine(none, verifiedParts(none))).toBeNull();
  });
});
