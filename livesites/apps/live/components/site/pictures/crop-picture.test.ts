// The favicon's and social picture's crop (docs/specs/040-publishing/publishing.md "Site Pictures"): it starts covering
// the frame, moves, never zooms past the size needed, and is never stretched.
import { describe, expect, it } from 'vitest';
import { pictureFits, pictureTooSmall } from '@livesites/design/site';
import { panPicture, zoomPicture } from '@liveworkspace/workbench/lib/image-crop-math';
import {
  CROP_UNITS,
  cropZoomMax,
  croppedName,
  croppedPart,
  keptSize,
  startCrop,
} from './crop-picture';

const WIDE = { width: 1600, height: 900 };
const TALL = { width: 700, height: 2000 };

describe('the crop', () => {
  it('starts at the middle of the picture, as large as fits', () => {
    const icon = croppedPart(startCrop('favicon', WIDE), WIDE);
    expect(icon).toMatchObject({ y: 0, width: 900, height: 900 });
    expect(icon.x).toBeCloseTo(350);
    const card = croppedPart(startCrop('social', TALL), TALL);
    expect(card.width).toBeCloseTo(700);
    expect(card.height).toBeCloseTo(367.5);
    expect(card.y).toBeCloseTo((2000 - 367.5) / 2);
  });

  it('moves to the picture’s edge and no further', () => {
    const left = panPicture(startCrop('favicon', WIDE), CROP_UNITS * 9, 40);
    expect(croppedPart(left, WIDE)).toMatchObject({ x: 0, y: 0, width: 900, height: 900 });
    const right = panPicture(left, -CROP_UNITS * 9, 0);
    expect(croppedPart(right, WIDE).x).toBeCloseTo(700);
  });

  it('zooms until the part is the least size needed, so no crop is too small', () => {
    for (const [kind, size] of [
      ['favicon', WIDE],
      ['favicon', { width: 200, height: 400 }],
      ['social', TALL],
      ['social', { width: 600, height: 600 }],
    ] as const) {
      const most = zoomPicture(startCrop(kind, size), cropZoomMax(kind, size));
      const kept = keptSize(kind, croppedPart(most, size));
      expect(pictureTooSmall(kind, kept)).toBe(false);
      expect(pictureFits(kind, kept)).toBe(true);
    }
    expect(cropZoomMax('social', { width: 600, height: 600 })).toBe(1);
  });

  it('keeps a large crop at the size it is shown, and never enlarges a small one', () => {
    const part = (width: number) => ({ x: 0, y: 0, width, height: width });
    expect(keptSize('favicon', part(900))).toEqual({ width: 512, height: 512 });
    expect(keptSize('favicon', part(200))).toEqual({ width: 200, height: 200 });
    expect(keptSize('social', part(3000))).toEqual({ width: 1200, height: 630 });
  });

  it('names the copy after the picture', () => {
    expect(croppedName('favicon', 'shop.front.jpg')).toBe('shop.front-favicon.png');
    expect(croppedName('social', '  ')).toBe('picture-social.jpg');
  });
});
