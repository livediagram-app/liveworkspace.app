import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  KEY_FAR,
  KEY_NEAR,
  flatBackgroundAlpha,
  flatGroundColour,
  isGraphic,
} from './flat-background';

// liveworkspace/docs/specs/011-workbench/remove-background.md "How the cut-out is made": the flat-background key.

type Px = [number, number, number];

// The 2560 by 1440 picture is 3.7 million pixels to seed and key; coverage on a CI runner makes that over 5 s, past
// vitest's default timeout (failed main at cbf0836, 2026-12-12). Coverage never judges the budget: cpuBudgetMs is
// unbounded there, and vitest-budgets reruns this file plain (docs/ci.md "Speed budgets").
const TIMEOUT_MS = 30_000;
const picture = (w: number, h: number, at: (x: number, y: number) => Px) => {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = at(x, y);
      rgba.set([r, g, b, 255], (y * w + x) * 4);
    }
  return rgba;
};
const WHITE: Px = [255, 255, 255];
const INK: Px = [20, 40, 160];

// A blue ring on white: its hole is white too, enclosed.
const ring = (x: number, y: number): Px => {
  const d = Math.hypot(x - 20, y - 20);
  return d > 6 && d < 12 ? INK : WHITE;
};

describe('flatGroundColour', () => {
  it('finds a flat border and its colour', () => {
    expect(flatGroundColour(picture(40, 40, ring), 40, 40)).toEqual([255, 255, 255]);
  });

  it('answers null when the border is not one colour', () => {
    const noisy = picture(40, 40, (x, y) => ((x + y) % 3 === 0 ? INK : WHITE));
    expect(flatGroundColour(noisy, 40, 40)).toBeNull();
  });
});

describe('isGraphic', () => {
  it('is true for a few flat colours and false for a gradient photo', () => {
    expect(isGraphic(picture(40, 40, ring))).toBe(true);
    expect(isGraphic(picture(64, 64, (x, y) => [x * 4, y * 4, (x * y) % 256]))).toBe(false);
    expect(isGraphic(new Uint8ClampedArray(0))).toBe(false);
  });
});

describe('flatBackgroundAlpha', () => {
  it('keys out the ground, the enclosed hole of a graphic included, and keeps the ink', () => {
    const alpha = flatBackgroundAlpha(picture(40, 40, ring), 40, 40)!;
    expect(alpha[0]).toBe(0);
    expect(alpha[20 * 40 + 20]).toBe(0); // the hole
    expect(alpha[20 * 40 + 29]).toBe(255); // the ring
  });

  it('keeps an enclosed patch of the ground colour in a photo-like picture', () => {
    // Noise inside a box keeps it from being a graphic; a white dot at its centre is enclosed.
    const at = (x: number, y: number): Px => {
      if (x < 8 || y < 8 || x > 55 || y > 55) return WHITE;
      if (x === 32 && y === 32) return WHITE;
      return [(x * 37) % 200, (y * 53) % 200, ((x + y) * 29) % 200];
    };
    const alpha = flatBackgroundAlpha(picture(64, 64, at), 64, 64)!;
    expect(alpha[0]).toBe(0);
    expect(alpha[32 * 64 + 32]).toBe(255);
  });

  it('ramps the edge over the band between near and far', () => {
    const mid = Math.round((KEY_NEAR + KEY_FAR) / 2 / Math.sqrt(3));
    const at = (x: number): Px =>
      x === 5 ? [255 - mid, 255 - mid, 255 - mid] : x > 5 ? INK : WHITE;
    const alpha = flatBackgroundAlpha(
      picture(12, 12, (x) => at(x)),
      12,
      12,
    );
    // The border is not flat (ink reaches it), so nothing is keyed.
    expect(alpha).toBeNull();
    const inner = (x: number, y: number): Px =>
      x === 0 || y === 0 || x === 11 || y === 11 ? WHITE : at(x);
    const keyed = flatBackgroundAlpha(picture(12, 12, inner), 12, 12)!;
    const v = keyed[6 * 12 + 5]!;
    expect(v).toBeGreaterThan(60);
    expect(v).toBeLessThan(200);
  });

  it('answers null for a picture too small to have a border', () => {
    expect(flatBackgroundAlpha(new Uint8ClampedArray(4), 1, 1)).toBeNull();
  });

  it('keys a 2560 by 1440 picture within its CPU budget', { timeout: TIMEOUT_MS }, () => {
    const big = picture(2560, 1440, (x, y) => (Math.hypot(x - 1280, y - 720) < 500 ? INK : WHITE));
    expect(cpuMsOf(() => flatBackgroundAlpha(big, 2560, 1440))).toBeLessThan(cpuBudgetMs(3000));
  });
});
