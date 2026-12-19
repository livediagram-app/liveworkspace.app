import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  drawElementPicture,
  framePicture,
  PICTURE_MAX_SCALE,
  PICTURE_PAD,
  PICTURE_ROOM,
} from './element-picture';

// Each product's docs/specs/008-canvas/element-menu-quick-bar.md "Resources": the element's picture, framed for the
// dialog's preview.
const drawn = (w: number, h: number) => ({
  markup: '<rect/>',
  bounds: { x: 100, y: 50, w, h },
  paper: '#0f172a',
});

afterEach(() => vi.restoreAllMocks());

describe('framePicture', () => {
  it('pads the view box so a border or shadow is never cut off, and keeps the markup and paper', () => {
    const p = framePicture(drawn(160, 80));
    expect(p.viewBox).toBe(
      `${100 - PICTURE_PAD} ${50 - PICTURE_PAD} ${160 + PICTURE_PAD * 2} ${80 + PICTURE_PAD * 2}`,
    );
    expect(p.markup).toBe('<rect/>');
    expect(p.paper).toBe('#0f172a');
  });

  it('fits a wide element to the width and a tall one to the height, keeping its proportions', () => {
    const wide = framePicture(drawn(1200, 100));
    expect(wide.width).toBe(PICTURE_ROOM.width);
    expect(wide.height).toBeLessThan(PICTURE_ROOM.height);
    const tall = framePicture(drawn(100, 900));
    expect(tall.height).toBe(PICTURE_ROOM.height);
    expect(tall.width).toBeLessThan(PICTURE_ROOM.width);
    expect(tall.width / tall.height).toBeCloseTo(116 / 916, 1);
  });

  it('shows a small element at most twice its size', () => {
    const icon = framePicture(drawn(16, 16));
    expect(icon.width).toBe((16 + PICTURE_PAD * 2) * PICTURE_MAX_SCALE);
    expect(icon.height).toBe((16 + PICTURE_PAD * 2) * PICTURE_MAX_SCALE);
  });

  it('draws an element with no size as a point, never a zero or negative box', () => {
    const p = framePicture(drawn(0, -4));
    expect(p.width).toBeGreaterThan(0);
    expect(p.height).toBeGreaterThan(0);
    expect(p.viewBox.split(' ').slice(2).map(Number)).toEqual([
      1 + PICTURE_PAD * 2,
      1 + PICTURE_PAD * 2,
    ]);
  });
});

describe('drawElementPicture', () => {
  it('frames what the editor drew', () => {
    expect(drawElementPicture('shape', () => drawn(40, 20))?.markup).toBe('<rect/>');
  });

  it('leaves no picture when the drawing throws, logged once per element kind', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const boom = () => {
      throw new TypeError('no face');
    };
    expect(drawElementPicture('broken-kind', boom)).toBeNull();
    expect(drawElementPicture('broken-kind', boom)).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![1]).toEqual({ kind: 'broken-kind', cause: 'TypeError: no face' });
    drawElementPicture('other-kind', () => {
      // oxlint-disable-next-line typescript/only-throw-error -- what a face's own code may throw
      throw 'not an error';
    });
    expect(warn.mock.calls[1]![1]).toEqual({ kind: 'other-kind', cause: 'unknown' });
  });
});
