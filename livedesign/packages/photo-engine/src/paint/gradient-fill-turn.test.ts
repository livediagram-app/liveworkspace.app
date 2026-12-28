import { describe, expect, it } from 'vitest';
import type { GradientFill, GradientStyle } from '../model/types';
import { flipRaster, rotateQuarter } from '../index';
import { fillGradientLine, flipGradientFill, renderGradient, turnGradientFill } from './gradient';

// docs/specs/031-photo/photo-pages.md "Changing the size": a gradient fill turns and flips with the photo. Checked
// against the fill's own picture turned or flipped.
const STYLES: GradientStyle[] = ['linear', 'radial', 'angle', 'reflected', 'diamond'];
const fill = (style: GradientStyle, angle = 30): GradientFill => ({
  kind: 'gradient',
  gradient: {
    colours: [
      { at: 0, colour: '#ff0000' },
      { at: 1, colour: '#0000ff' },
    ],
    opacities: [{ at: 0, opacity: 1 }],
  },
  style,
  angle,
  scale: 0.8,
});
const draw = (f: GradientFill, width: number, height: number) => {
  const { from, to } = fillGradientLine(width, height, f.angle, f.scale, f.style);
  const rect = { x: 0, y: 0, width, height };
  return renderGradient(f.gradient, f.style, from, to, rect, {
    reverse: !!f.reverse,
    dither: false,
  });
};
// The share of pixels more than a few levels apart: a sweep's seam may fall a pixel either side.
const apart = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i]! - b[i]!) > 3) n++;
  return n / a.length;
};
const W = 40;
const H = 20;

describe('a gradient fill', () => {
  it('sweeps round the middle of the photo in the Angle style, showing every colour', () => {
    const sweep = draw(fill('angle', 0), 40, 40);
    // Just past the line and just before it, right of the centre: the first colour and the last.
    expect(sweep.data.slice((21 * 40 + 39) * 4, (21 * 40 + 39) * 4 + 3)[0]).toBeGreaterThan(240);
    expect(sweep.data.slice((18 * 40 + 39) * 4, (18 * 40 + 39) * 4 + 3)[2]).toBeGreaterThan(240);
    // Straight across from it, close by the centre, half way.
    const half = sweep.data.slice((20 * 40 + 15) * 4, (20 * 40 + 15) * 4 + 3);
    expect(Math.abs(half[0]! - half[2]!)).toBeLessThan(20);
  });
});

describe('a gradient fill turned with its photo', () => {
  it.each(STYLES)('draws a %s fill as its own picture turned', (style) => {
    for (const turn of [90, 180, 270] as const) {
      const to = turn === 180 ? { width: W, height: H } : { width: H, height: W };
      const f = turnGradientFill(fill(style), turn, { from: { width: W, height: H }, to });
      const want = rotateQuarter(draw(fill(style), W, H), turn);
      expect(apart(draw(f, to.width, to.height).data, want.data)).toBeLessThan(0.03);
    }
  });

  it.each(STYLES)('draws a %s fill as its own picture flipped', (style) => {
    for (const across of [true, false]) {
      const want = flipRaster(draw(fill(style), W, H), across);
      const got = draw(flipGradientFill(fill(style), across), W, H);
      expect(apart(got.data, want.data)).toBeLessThan(0.03);
    }
  });

  it('keeps its angle within a half turn, and its scale for a crop', () => {
    expect(turnGradientFill(fill('linear', -170), 30)).toMatchObject({ angle: 160, scale: 0.8 });
    expect(turnGradientFill(fill('linear', 180), 360).angle).toBe(180);
    expect(flipGradientFill(flipGradientFill(fill('angle'), true), true)).toEqual(fill('angle'));
  });
});
