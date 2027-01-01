import type { Catchup } from '@livemanage/people';
import { describe, expect, it } from 'vitest';
import { alongTwelveMonths, alongYear, moodPath, moodPoints, moodY } from './mood';

const catchup = (date: string, sentiment: Catchup['sentiment']) => ({
  id: date,
  record: { kind: 'catchup', date, sentiment } as Catchup,
});

describe('the mood line', () => {
  it('puts the middle of a month under its label', () => {
    expect(alongYear('2026-06-15')).toBeCloseTo((5 + 14.5 / 30) / 12);
    expect(alongYear('2026-01-01')).toBeGreaterThan(0);
    expect(alongYear('2026-12-31')).toBeLessThan(1);
  });
  it('covers this month and the eleven before it', () => {
    expect(alongTwelveMonths('2025-04-01', '2026-03-20')).toBeCloseTo(0, 1);
    expect(alongTwelveMonths('2026-03-31', '2026-03-20')).toBeCloseTo(1, 1);
    expect(alongTwelveMonths('2025-03-31', '2026-03-20')).toBeNull();
    expect(alongTwelveMonths('2026-04-01', '2026-03-20')).toBeNull();
  });
  it('leaves out catchups without a feeling and orders the rest', () => {
    const points = moodPoints(
      [catchup('2026-05-01', 'good'), catchup('2026-02-01', 'rough'), catchup('2026-03-01', null)],
      alongYear,
    );
    expect(points.map((p) => p.sentiment)).toEqual(['rough', 'good']);
  });
  it('draws better feelings higher, edge to edge', () => {
    expect([0, 1, 2, 3, 4].map((l) => moodY(l))).toEqual(
      [0, 1, 2, 3, 4].map((l) => moodY(l)).toSorted((a, b) => b - a),
    );
    const path = moodPath([
      { x: 0.2, level: 2 },
      { x: 0.8, level: 3 },
    ]);
    expect(path.startsWith('M0 68.0')).toBe(true);
    expect(path.endsWith('L1000 28.5')).toBe(true);
    expect(moodPath([])).toBe('');
  });
});
