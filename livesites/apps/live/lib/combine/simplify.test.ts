import { describe, expect, it } from 'vitest';
import { simplifyRing } from './simplify';

describe('simplifyRing', () => {
  it('drops the closing repeat and points on a straight run', () => {
    expect(
      simplifyRing([
        [0, 0],
        [5, 0],
        [10, 0],
        [10, 10],
        [0, 10],
        [0, 0],
      ]),
    ).toEqual([
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ]);
  });

  it('gives nothing for a ring that collapses', () => {
    expect(
      simplifyRing([
        [0, 0],
        [1, 0],
        [2, 0],
      ]),
    ).toEqual([]);
  });

  it('keeps a point that folds back past its neighbours', () => {
    // A thin spike out to (20, 0) and back: collinear, but outside the segment it would merge into.
    const ring = simplifyRing([
      [0, 0],
      [20, 0],
      [10, 0.01],
      [10, 10],
      [0, 10],
    ]);
    expect(ring.some(([x]) => x === 20)).toBe(true);
  });
});
