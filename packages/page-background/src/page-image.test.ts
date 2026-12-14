import { describe, expect, it } from 'vitest';
import {
  defaultPageImageOverlay,
  isPageImageId,
  mixHex,
  PAGE_IMAGE_OVERLAY_MAX,
  pageImageIds,
  pageImageOverlayColor,
  pageImageTone,
  parsePageImageFill,
  samePageImage,
  withPageImageIds,
  type PageImageFill,
} from './page-image';

// A page painted with a picture (docs/specs/007-editor/pages-mode.md "Image backgrounds").
const ID = '3f2b8c1e-0d4a-4f7e-9b1c-2a6d8e0f1a2b';
const RASTER = 'data:image/png;base64,iVBORw0KGgo=';

describe('isPageImageId', () => {
  it('takes a gallery id or an inline raster, and nothing else', () => {
    expect(isPageImageId(ID)).toBe(true);
    expect(isPageImageId(RASTER)).toBe(true);
    expect(isPageImageId('https://example.org/a.png')).toBe(false);
    expect(isPageImageId('data:image/svg+xml;base64,AAAA')).toBe(false);
    expect(isPageImageId('')).toBe(false);
    expect(isPageImageId(7)).toBe(false);
  });
});

describe('defaultPageImageOverlay', () => {
  it('washes light on a light canvas and dark on a dark one', () => {
    expect(defaultPageImageOverlay(false)).toEqual({ kind: 'light', strength: 0.6 });
    expect(defaultPageImageOverlay(true)).toEqual({ kind: 'dark', strength: 0.6 });
  });
});

describe('parsePageImageFill', () => {
  it('keeps every valid field and drops a preview', () => {
    const credit = { text: 'By someone, CC BY 4.0', sourceUrl: 'https://example.org/p' };
    expect(
      parsePageImageFill({
        kind: 'image',
        imageId: ID,
        tone: '#336699',
        overlay: { kind: 'tint', strength: 0.5, color: '#ff0000' },
        position: 'top',
        blur: 0.5,
        credit,
        preview: 'https://example.org/thumb.jpg',
      }),
    ).toEqual({
      kind: 'image',
      imageId: ID,
      tone: '#336699',
      overlay: { kind: 'tint', strength: 0.5, color: '#ff0000' },
      position: 'top',
      blur: 0.5,
      credit,
    });
  });

  it('refuses a fill that is not an image, or names no page picture', () => {
    expect(parsePageImageFill({ kind: 'solid', imageId: ID })).toBeUndefined();
    expect(
      parsePageImageFill({ kind: 'image', imageId: 'https://example.org/a.png' }),
    ).toBeUndefined();
  });

  it('drops invalid optional fields and keeps the picture', () => {
    expect(
      parsePageImageFill({
        kind: 'image',
        imageId: ID,
        tone: 'red',
        overlay: { kind: 'tint', strength: 0.5 },
        position: 'middle',
        blur: 'soft',
        credit: 'someone',
      }),
    ).toEqual({ kind: 'image', imageId: ID });
  });

  it('drops an overlay of no known kind, without a number, or that is not an object', () => {
    for (const overlay of [
      null,
      'light',
      { kind: 'glow', strength: 0.5 },
      { kind: 'light', strength: '0.5' },
      { kind: 'light', strength: Number.NaN },
      { kind: 'tint', strength: 0.5, color: 'blue' },
    ]) {
      expect(parsePageImageFill({ kind: 'image', imageId: ID, overlay })?.overlay).toBeUndefined();
    }
  });

  it('clamps an overlay strength to between none and the most it covers, and drops a non-tint colour', () => {
    expect(
      parsePageImageFill({
        kind: 'image',
        imageId: ID,
        overlay: { kind: 'dark', strength: 4, color: '#ff0000' },
      })?.overlay,
    ).toEqual({ kind: 'dark', strength: PAGE_IMAGE_OVERLAY_MAX });
    expect(
      parsePageImageFill({ kind: 'image', imageId: ID, overlay: { kind: 'fade', strength: -1 } })
        ?.overlay,
    ).toEqual({ kind: 'fade', strength: 0 });
  });
});

describe('samePageImage', () => {
  const a: PageImageFill = {
    kind: 'image',
    imageId: ID,
    position: 'top',
    overlay: { kind: 'tint', strength: 0.5, color: '#ff0000' },
  };

  it('is the same picture, overlay and position, with no blur matching a blur of 0', () => {
    expect(samePageImage(a, { ...a })).toBe(true);
    expect(samePageImage({ ...a, blur: 0 }, a)).toBe(true);
  });

  it('differs on any of them', () => {
    expect(samePageImage(a, { ...a, imageId: RASTER })).toBe(false);
    expect(samePageImage(a, { ...a, position: 'bottom' })).toBe(false);
    expect(samePageImage(a, { ...a, blur: 0.4 })).toBe(false);
    expect(samePageImage(a, { ...a, overlay: { kind: 'light', strength: 0.5 } })).toBe(false);
    expect(samePageImage(a, { ...a, overlay: { ...a.overlay!, strength: 0.2 } })).toBe(false);
    expect(samePageImage(a, { ...a, overlay: { ...a.overlay!, color: '#00ff00' } })).toBe(false);
    expect(samePageImage(a, { ...a, overlay: undefined })).toBe(false);
  });
});

describe('pageImageOverlayColor', () => {
  it('washes toward white, the dark paper or the tint', () => {
    expect(pageImageOverlayColor({ kind: 'light', strength: 0.5 })).toBe('#ffffff');
    expect(pageImageOverlayColor({ kind: 'fade', strength: 0.5 })).toBe('#ffffff');
    expect(pageImageOverlayColor({ kind: 'dark', strength: 0.5 })).toBe('#0f172a');
    expect(pageImageOverlayColor({ kind: 'tint', strength: 0.5, color: '#ff0000' })).toBe(
      '#ff0000',
    );
    expect(pageImageOverlayColor({ kind: 'tint', strength: 0.5 })).toBe('#ffffff');
  });
});

describe('mixHex', () => {
  it('moves one colour toward another', () => {
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
});

describe('pageImageTone', () => {
  it('reads an unsampled or invalid tone as mid grey', () => {
    expect(pageImageTone({})).toBe('#808080');
    expect(pageImageTone({ tone: 'red' })).toBe('#808080');
  });

  it('is the tone itself with no overlay', () => {
    expect(pageImageTone({ tone: '#336699' })).toBe('#336699');
  });

  it('moves the tone toward the overlay by its strength, a fade by half of it', () => {
    expect(pageImageTone({ tone: '#000000', overlay: { kind: 'light', strength: 0.5 } })).toBe(
      '#808080',
    );
    expect(pageImageTone({ tone: '#000000', overlay: { kind: 'fade', strength: 1 } })).toBe(
      '#808080',
    );
  });
});

describe('pageImageIds', () => {
  it('lists each picture a tab names once, in page order, skipping anything else', () => {
    expect(
      pageImageIds([
        { background: { fill: { kind: 'image', imageId: ID } } },
        { background: { fill: { kind: 'solid', color: '#fff' } } },
        { background: { fill: { kind: 'image', imageId: 'https://example.org/a.png' } } },
        null,
        'page',
        {},
        { background: { fill: { kind: 'image', imageId: RASTER } } },
        { background: { fill: { kind: 'image', imageId: ID } } },
      ]),
    ).toEqual([ID, RASTER]);
  });

  it('is empty for stored pages that are not a list', () => {
    expect(pageImageIds(undefined)).toEqual([]);
    expect(pageImageIds({ pages: [] })).toEqual([]);
  });
});

describe('withPageImageIds', () => {
  type P = { id: string; background?: { fill?: unknown } };
  const pages: P[] = [
    { id: 'a', background: { fill: { kind: 'image', imageId: 'old' } } },
    { id: 'b', background: { fill: { kind: 'solid', color: '#fff' } } },
    { id: 'c' },
    { id: 'd', background: { fill: { kind: 'image', imageId: 'kept' } } },
  ];

  it('swaps the ids the mapping names and keeps the rest', () => {
    const next = withPageImageIds(pages, new Map([['old', 'new']]))!;
    expect(next).not.toBe(pages);
    expect(next[0]).toEqual({ id: 'a', background: { fill: { kind: 'image', imageId: 'new' } } });
    expect(next.slice(1)).toEqual(pages.slice(1));
    expect(next[1]).toBe(pages[1]);
  });

  it('hands back the same array when nothing changes', () => {
    expect(withPageImageIds(pages, new Map())).toBe(pages);
    expect(withPageImageIds(pages, new Map([['missing', 'x']]))).toBe(pages);
    expect(withPageImageIds(pages, new Map([['kept', 'kept']]))).toBe(pages);
    expect(withPageImageIds(undefined, new Map([['old', 'new']]))).toBeUndefined();
  });
});
