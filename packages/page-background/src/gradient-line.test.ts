import { describe, expect, it } from 'vitest';
import { pageGradientLine } from './gradient-line';

describe('pageGradientLine', () => {
  const box = { x: 10, y: 20, width: 200, height: 100 };

  it('runs left to right at 90deg, across the whole box', () => {
    const l = pageGradientLine({ angle: 90 }, box);
    expect(l.x1).toBeCloseTo(10);
    expect(l.x2).toBeCloseTo(210);
    expect(l.y1).toBeCloseTo(70);
    expect(l.y2).toBeCloseTo(70);
  });

  it('runs bottom to top at 0deg', () => {
    const l = pageGradientLine({ angle: 0 }, box);
    expect(l.y1).toBeCloseTo(120);
    expect(l.y2).toBeCloseTo(20);
    expect(l.x1).toBeCloseTo(l.x2);
  });
});
