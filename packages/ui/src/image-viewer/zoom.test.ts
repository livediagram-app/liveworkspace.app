import { describe, expect, it } from 'vitest';
import {
  FIT,
  SWIPE_CLOSE_PX,
  SWIPE_MIN_PX,
  ZOOM_MAX,
  clampPan,
  clampScale,
  fitSize,
  onPicture,
  stepScale,
  swipeOf,
  zoomAbout,
  zoomPercent,
} from './zoom';

// liveworkspace/docs/specs/006-media/image-viewer.md "Zoom and pan", "Moving through the pictures", "Closing".

const room = { width: 1000, height: 600 };

describe('fitSize', () => {
  it('fits a landscape picture to the width and a portrait one to the height', () => {
    expect(fitSize({ width: 4000, height: 2000 }, room)).toEqual({ width: 1000, height: 500 });
    expect(fitSize({ width: 1200, height: 2400 }, room)).toEqual({ width: 300, height: 600 });
  });

  it('never draws a small picture larger than its own pixels', () => {
    expect(fitSize({ width: 200, height: 100 }, room)).toEqual({ width: 200, height: 100 });
  });

  it('has no box before anything is measured', () => {
    expect(fitSize({ width: 0, height: 0 }, room)).toEqual({ width: 0, height: 0 });
    expect(fitSize({ width: 10, height: 10 }, { width: 0, height: 0 })).toEqual({
      width: 0,
      height: 0,
    });
  });
});

describe('zoom', () => {
  it('clamps between fit and 800%', () => {
    expect(clampScale(0.2)).toBe(1);
    expect(clampScale(20)).toBe(ZOOM_MAX);
    expect(clampScale(Number.NaN)).toBe(1);
    expect(stepScale(1, 1)).toBe(1.5);
    expect(stepScale(1.5, -1)).toBe(1);
    expect(stepScale(1, -1)).toBe(1);
    expect(zoomPercent(2.25)).toBe(225);
  });

  it('keeps the point under the pointer where it is', () => {
    const box = { width: 1000, height: 500 };
    const at = { x: 200, y: 100 };
    const v = zoomAbout(FIT, 2, at, box, room);
    // The picture's point under `at` (200, 100 from its centre) is 400, 200 from it at 2x: the pan puts it back.
    expect(v).toEqual({ scale: 2, x: -200, y: -100 });
  });

  it('goes back to no pan at fit', () => {
    expect(zoomAbout({ scale: 3, x: 50, y: 20 }, 0.5, { x: 9, y: 9 }, room, room)).toEqual(FIT);
  });

  it('holds the pan so the edges stay outside the stage, and centres a side that fits', () => {
    const box = { width: 1000, height: 200 };
    // At 2x the picture is 2000 x 400 in a 1000 x 600 stage: x may go 500 either way, y none.
    expect(clampPan({ scale: 2, x: 900, y: 80 }, box, room)).toEqual({ scale: 2, x: 500, y: 0 });
    expect(clampPan({ scale: 2, x: -900, y: -80 }, box, room)).toEqual({ scale: 2, x: -500, y: 0 });
  });

  it('knows a press on the picture from one beside it', () => {
    const box = { width: 400, height: 300 };
    expect(onPicture({ x: 190, y: 0 }, FIT, box)).toBe(true);
    expect(onPicture({ x: 210, y: 0 }, FIT, box)).toBe(false);
    expect(onPicture({ x: 390, y: 0 }, { scale: 2, x: 0, y: 0 }, box)).toBe(true);
  });
});

describe('swipeOf', () => {
  it('moves on a horizontal swipe', () => {
    expect(swipeOf(-SWIPE_MIN_PX, 4, 200)).toBe('next');
    expect(swipeOf(SWIPE_MIN_PX + 10, -4, 200)).toBe('previous');
  });

  it('closes on a long swipe down or a quick flick, and springs back otherwise', () => {
    expect(swipeOf(0, SWIPE_CLOSE_PX, 600)).toBe('close');
    expect(swipeOf(0, 40, 50)).toBe('close');
    expect(swipeOf(0, 60, 600)).toBeNull();
    expect(swipeOf(0, -200, 100)).toBeNull();
  });

  it('is nothing for a press', () => {
    expect(swipeOf(3, 2, 80)).toBeNull();
  });
});
