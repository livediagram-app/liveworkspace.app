// The surround's pattern thins at a far zoom (docs/specs/008-canvas/canvas-and-palette.md "Canvas").
import { describe, expect, it } from 'vitest';
import { PATTERN_MIN_SCALE, surroundPatternScale } from './canvas-main-style';

describe('surroundPatternScale', () => {
  it('scales with the zoom while the dots are far enough apart', () => {
    expect(surroundPatternScale(1, 1)).toBe(1);
    expect(surroundPatternScale(1, 0.6)).toBeCloseTo(0.6);
    expect(surroundPatternScale(2, 3)).toBe(6);
  });

  it('drops every other dot each time they would crowd, so 10% never draws a moiré', () => {
    // 24px dots at 10% would be 2.4px apart; doubled three times they are 19.2px apart.
    expect(surroundPatternScale(1, 0.1)).toBeCloseTo(0.8);
    for (const zoom of [0.1, 0.13, 0.2, 0.3, 0.45])
      for (const size of [0.5, 1, 2]) {
        const s = surroundPatternScale(size, zoom);
        expect(s).toBeGreaterThanOrEqual(PATTERN_MIN_SCALE);
        // A whole power of two of the zoomed tile: the dots that stay are the same world dots.
        expect(Math.log2(s / (size * zoom)) % 1).toBeCloseTo(0);
      }
  });

  it('leaves a broken zoom alone', () => {
    expect(surroundPatternScale(1, 0)).toBe(1);
    expect(surroundPatternScale(1, Number.NaN)).toBe(1);
  });
});
