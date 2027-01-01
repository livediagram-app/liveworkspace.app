import { describe, expect, it } from 'vitest';
import { areaPath, linePath, PAD_TOP, plot, VIEW_H, VIEW_W } from './trend-line';

describe('a trend line', () => {
  it('spans its box, the peak at its top and nothing just above its floor', () => {
    const points = plot([0, 5, 10], 10);
    expect(points).toEqual([
      { x: 0, y: VIEW_H - PAD_TOP },
      { x: 50, y: (VIEW_H - PAD_TOP) / 2 },
      { x: VIEW_W, y: 0 },
    ]);
    expect(linePath(points)).toBe('M 0 92 L 50 46 L 100 0');
    expect(areaPath(points)).toBe('M 0 92 L 50 46 L 100 0 L 100 100 L 0 100 Z');
  });
  it('centres a single day and draws nothing of none', () => {
    expect(plot([3], 3)).toEqual([{ x: 50, y: 0 }]);
    expect(areaPath([])).toBe('');
  });
});
