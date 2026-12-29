import { describe, expect, it } from 'vitest';
import { FOOT_SLACK, TOP_SLACK, boundsShift } from './site-scroll-bounds';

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
