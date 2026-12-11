import { describe, expect, it } from 'vitest';
import { wheelZoomFactor } from './canvas-wheel';

describe('wheelZoomFactor', () => {
  it('zooms in on a scroll up and out on a scroll down, by the same step', () => {
    const inward = wheelZoomFactor(-100, 0);
    const outward = wheelZoomFactor(100, 0);
    expect(inward).toBeGreaterThan(1);
    expect(outward).toBeLessThan(1);
    expect(inward * outward).toBeCloseTo(1, 10);
  });
  it('treats a line scroll like its pixels', () => {
    expect(wheelZoomFactor(3, 1)).toBeCloseTo(wheelZoomFactor(99, 0), 10);
  });
});
