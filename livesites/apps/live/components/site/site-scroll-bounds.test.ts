import { describe, expect, it } from 'vitest';
import {
  FOOT_SLACK,
  STRETCH,
  TOP_SLACK,
  boundsShift,
  rawOf,
  stretchOf,
  stretched,
} from './site-scroll-bounds';

const canvas = { top: 0, bottom: 900 };
const clear = 80;

describe('the pages stay in reach', () => {
  it('leaves pages in reach where they are', () => {
    expect(boundsShift({ top: 100, bottom: 3000 }, canvas, clear)).toBe(0);
    expect(boundsShift({ top: -2000, bottom: 850 }, canvas, clear)).toBe(0);
  });

  it('brings a top scrolled far down back under the chrome', () => {
    expect(boundsShift({ top: 800, bottom: 4000 }, canvas, clear)).toBe(clear + TOP_SLACK - 800);
  });

  it('brings a foot scrolled far up back near the bottom', () => {
    expect(boundsShift({ top: -3000, bottom: 200 }, canvas, clear)).toBe(900 - FOOT_SLACK - 200);
  });

  it('keeps a page shorter than the canvas at its top', () => {
    expect(boundsShift({ top: 0, bottom: 300 }, canvas, clear)).toBe(clear + TOP_SLACK);
    expect(boundsShift({ top: 100, bottom: 400 }, canvas, clear)).toBe(clear + TOP_SLACK - 100);
  });
});

describe('past the reach the pages stretch softly', () => {
  it('gives about half of a small scroll, ever less of a long one, and never more than STRETCH', () => {
    expect(stretchOf(0)).toBe(0);
    expect(stretchOf(10)).toBeGreaterThan(5);
    expect(stretchOf(10)).toBeLessThan(10);
    expect(stretchOf(400) - stretchOf(300)).toBeLessThan(stretchOf(100) - stretchOf(0));
    expect(stretchOf(1e9)).toBeLessThan(STRETCH);
  });

  it('undoes itself', () => {
    for (const raw of [0, 5, 60, 300]) expect(rawOf(stretchOf(raw))).toBeCloseTo(raw, 6);
  });

  it('adds a further scroll to the stretch already shown, in either direction', () => {
    const first = stretched(40, 0);
    expect(first).toBeCloseTo(stretchOf(40), 6);
    // The person scrolls 20 px more: the pages now sit `first + 20` past the reach before this check.
    expect(stretched(first + 20, first)).toBeCloseTo(stretchOf(60), 6);
    expect(stretched(-(first + 20), -first)).toBeCloseTo(-stretchOf(60), 6);
    // A turn to the other side starts afresh.
    expect(stretched(-30, first)).toBeCloseTo(-stretchOf(30), 6);
  });
});
