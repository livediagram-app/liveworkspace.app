import { describe, expect, it } from 'vitest';
import { trailOf } from './CompareMarks';

describe('trailOf', () => {
  it('runs from the edge of where it was to the edge of where it is, off both labels', () => {
    expect(
      trailOf({ x: 0, y: 0, width: 100, height: 60 }, { x: 300, y: 0, width: 100, height: 60 }),
    ).toEqual({
      from: { x: 100, y: 30 },
      to: { x: 300, y: 30 },
    });
  });

  it('draws none when the two places overlap along the move', () => {
    expect(
      trailOf({ x: 0, y: 0, width: 200, height: 72 }, { x: 0, y: 23, width: 200, height: 72 }),
    ).toBeNull();
  });
});
