import { svgPathBbox } from 'svg-path-bbox';
import { describe, expect, it } from 'vitest';

import { BRAND_ICON_CATALOG } from './brand-icon-catalog';
import * as lucide from './lucide.generated';
import { pathBounds } from './path-bounds';

const box = (d: string) => {
  const b = pathBounds(d);
  return [b.minX, b.minY, b.maxX, b.maxY];
};
// How far the widest side of our box is from the library's, whose arcs are cubic approximations.
const off = (d: string) => {
  const theirs = svgPathBbox(d);
  return Math.max(...box(d).map((v, i) => Math.abs(v - theirs[i]!)));
};

describe('pathBounds', () => {
  it('measures every vendored glyph as svg-path-bbox does', () => {
    const paths = Object.values(lucide as Record<string, unknown>)
      .flatMap((prims) => (Array.isArray(prims) ? (prims as { t: string; d?: string }[]) : []))
      .flatMap((p) => (p.t === 'path' && p.d ? [p.d] : []));
    expect(paths.length).toBeGreaterThan(500);
    expect(paths.filter((d) => !(off(d) < 0.005))).toEqual([]);
  });

  it('measures every brand mark as svg-path-bbox does', () => {
    const paths = [
      ...JSON.stringify(BRAND_ICON_CATALOG).matchAll(/\bd=\\"([^"\\]+)\\"|"d":"([^"\\]+)"/g),
    ].map((m) => m[1] ?? m[2]!);
    expect(paths.length).toBeGreaterThan(50);
    expect(paths.filter((d) => !(off(d) < 0.005))).toEqual([]);
  });

  it.each([
    ['lines, relative and not', 'M4 4L20 20h-4v3l-2-9H1V2z'],
    ['numbers run together', 'M10-5.5.5L-3e1 1.5E1'],
    ['a move whose numbers repeat', 'm1 1 4 4 4-9M20 20 30 5'],
    ['a line after a close, from the start again', 'M5 5h10v10zl-3-3zm-4 1h-2'],
    ['a cubic and its smooth follower', 'M0 0C0 20 10 20 10 0S20-30 30 0s4 9 9 2'],
    ['a smooth cubic with nothing to mirror', 'M0 0S20-30 30 0'],
    ['a cubic that is nearly a quadratic', 'M0 0C2 4 4 4 6 0'],
    ['a quadratic and its smooth followers', 'M0 0Q10 20 20 0T40 0t9 3'],
    ['a smooth quadratic with nothing to mirror', 'M3 3T9 12'],
    ['arcs each way round', 'M10 10A6 6 0 0 1 20 10A6 6 0 1 0 10 10a6 6 0 1 1 3 5'],
    ['tilted arcs', 'M10 10A9 4 30 1 1 20 18A9 4 -50 0 0 3 3'],
    ['an arc whose radii are too short', 'M0 0A1 1 0 0 1 10 0'],
    ['an arc with no radius, and one going nowhere', 'M0 0A0 5 0 0 1 10 9A5 5 0 1 1 10 9'],
    ['arc flags run into the next number', 'M10 10a2 2 0 012 2a2 2 0 11-3-1'],
  ])('measures %s', (_, d) => {
    expect(off(d)).toBeLessThan(0.02);
  });

  it('never counts a control point the curve does not reach', () => {
    expect(box('M0 0C0 20 10 20 10 0')).toEqual([0, 0, 10, 15]);
  });

  it('reads up to the first thing that is not path data', () => {
    expect(box('M1 2L5 6 junk L99 99')).toEqual([1, 2, 5, 6]);
    expect(box('M1 2L5 6L7')).toEqual([1, 2, 5, 6]);
    const nothing = [Infinity, Infinity, -Infinity, -Infinity];
    expect(box('')).toEqual(nothing);
    expect(box('L5 5')).toEqual(nothing);
  });
});
