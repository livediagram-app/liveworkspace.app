import { describe, expect, it } from 'vitest';
import {
  capSize,
  isDrag,
  MAX_EDGE,
  placeCrop,
  rectBetween,
  shotScale,
  sizeLabel,
  sourceRect,
} from './crop';

const bounds = { w: 1440, h: 900 };

describe('rectBetween', () => {
  it('is the same rectangle whichever way the drag went', () => {
    const r = { x: 100, y: 50, w: 200, h: 120 };
    expect(rectBetween({ x: 100, y: 50 }, { x: 300, y: 170 }, bounds)).toEqual(r);
    expect(rectBetween({ x: 300, y: 170 }, { x: 100, y: 50 }, bounds)).toEqual(r);
    expect(rectBetween({ x: 300, y: 50 }, { x: 100, y: 170 }, bounds)).toEqual(r);
  });

  it('stays inside the viewport when the pointer leaves it', () => {
    expect(rectBetween({ x: 1400, y: 880 }, { x: 1600, y: 1000 }, bounds)).toEqual({
      x: 1400,
      y: 880,
      w: 40,
      h: 20,
    });
    expect(rectBetween({ x: -20, y: -5 }, { x: 10, y: 10 }, bounds)).toEqual({
      x: 0,
      y: 0,
      w: 10,
      h: 10,
    });
  });
});

describe('isDrag and sizeLabel', () => {
  it('treats a tiny movement as a click', () => {
    expect(isDrag({ x: 0, y: 0, w: 7, h: 100 })).toBe(false);
    expect(isDrag({ x: 0, y: 0, w: 8, h: 8 })).toBe(true);
  });

  it('reads the size as whole CSS pixels', () => {
    expect(sizeLabel({ x: 0, y: 0, w: 575.6, h: 332.2 })).toBe('576 × 332');
  });
});

describe('the area in the shot', () => {
  it('reads the pixel ratio off the shot itself', () => {
    expect(shotScale({ w: 2880, h: 1800 }, bounds)).toBe(2);
    expect(shotScale({ w: 1440, h: 900 }, bounds)).toBe(1);
    // Zoomed to 125% on a 2x screen.
    expect(shotScale({ w: 3600, h: 2250 }, bounds)).toBe(2.5);
    expect(shotScale({ w: 100, h: 100 }, { w: 0, h: 0 })).toBe(1);
  });

  it('crops at the device pixel ratio', () => {
    const shot = { w: 2880, h: 1800 };
    expect(sourceRect({ x: 432, y: 138, w: 576, h: 332 }, 2, shot)).toEqual({
      x: 864,
      y: 276,
      w: 1152,
      h: 664,
    });
  });

  it('rounds fractional ratios to whole pixels and never reads past the shot', () => {
    const shot = { w: 2160, h: 1350 };
    expect(sourceRect({ x: 10.3, y: 0, w: 99.7, h: 50 }, 1.5, shot)).toEqual({
      x: 15,
      y: 0,
      w: 150,
      h: 75,
    });
    expect(sourceRect({ x: 1400, y: 880, w: 100, h: 100 }, 1.5, shot)).toEqual({
      x: 2100,
      y: 1320,
      w: 60,
      h: 30,
    });
  });
});

describe('capSize', () => {
  it('leaves a small crop alone', () => {
    expect(capSize({ w: 1200, h: 800 })).toEqual({ w: 1200, h: 800 });
  });

  it('scales the longest edge down to the cap, keeping the shape', () => {
    expect(capSize({ w: 5120, h: 2880 })).toEqual({ w: MAX_EDGE, h: 1440 });
    expect(capSize({ w: 1000, h: 4000 }, 2000)).toEqual({ w: 500, h: 2000 });
  });
});

describe('placeCrop', () => {
  const room = { x: 16, y: 16, w: 1408, h: 560 };

  it('keeps the crop where it was taken when it fits above the tray', () => {
    const area = { x: 432, y: 138, w: 576, h: 332 };
    expect(placeCrop(area, room)).toEqual(area);
  });

  it('scales a tall crop down into the room, centred', () => {
    const placed = placeCrop({ x: 0, y: 0, w: 1440, h: 900 }, room);
    expect(placed.h).toBeCloseTo(560);
    expect(placed.w).toBeCloseTo(896);
    expect(placed.x).toBeCloseTo(16 + (1408 - 896) / 2);
    expect(placed.y).toBeCloseTo(16);
  });

  it('moves but never enlarges a small crop that sits under the tray', () => {
    const placed = placeCrop({ x: 100, y: 700, w: 200, h: 100 }, room);
    expect(placed.w).toBe(200);
    expect(placed.h).toBe(100);
    expect(placed.y).toBeCloseTo(16 + 230);
  });
});
