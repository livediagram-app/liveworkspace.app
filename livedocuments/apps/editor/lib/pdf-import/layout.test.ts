// docs/specs/020-import-export/pdf-import.md "Slides or an article", "Each page becomes a picture".
import { describe, expect, it } from 'vitest';
import { articleSizeForPdf, fitInside, pdfRenderSize, pdfTabKind, slideSizeForPdf } from './layout';

const A4 = { widthPt: 595, heightPt: 842 };
const LETTER = { widthPt: 612, heightPt: 792 };
const WIDE = { widthPt: 960, heightPt: 540 };
const CLASSIC = { widthPt: 720, heightPt: 540 };

describe('pdfTabKind', () => {
  it('keeps the tab’s own kind whatever the switch or the page says', () => {
    expect(pdfTabKind('slide', 'article', WIDE)).toBe('article');
    expect(pdfTabKind('auto', 'slide', A4)).toBe('slide');
  });

  it('follows the switch on an empty tab', () => {
    expect(pdfTabKind('slide', null, A4)).toBe('slide');
    expect(pdfTabKind('article', null, WIDE)).toBe('article');
  });

  it('matches the first page: landscape makes slides, portrait and square an article', () => {
    expect(pdfTabKind('auto', null, WIDE)).toBe('slide');
    expect(pdfTabKind('auto', null, A4)).toBe('article');
    expect(pdfTabKind('auto', null, { widthPt: 500, heightPt: 500 })).toBe('article');
  });
});

describe('pdfRenderSize', () => {
  it('draws at twice the page’s size on screen', () => {
    // 300 x 200 pt is 400 x 267 px on screen.
    expect(pdfRenderSize({ widthPt: 300, heightPt: 200 })).toEqual({ width: 800, height: 533 });
  });

  it('caps the longest side at the image pipeline’s 2048 px, keeping the shape', () => {
    expect(pdfRenderSize(LETTER)).toEqual({ width: 1583, height: 2048 });
    expect(pdfRenderSize(WIDE)).toEqual({ width: 2048, height: 1152 });
  });

  it('never gives a side under 1 px', () => {
    expect(pdfRenderSize({ widthPt: 0, heightPt: -4 })).toEqual({ width: 1, height: 1 });
  });
});

describe('page sizes', () => {
  it('takes the slide size nearest the first page', () => {
    expect(slideSizeForPdf(WIDE)).toBe('slide');
    expect(slideSizeForPdf(CLASSIC)).toBe('slide-classic');
    expect(slideSizeForPdf(A4)).toBe('slide-classic');
  });

  it('takes the paper size nearest the first page, either way round', () => {
    expect(articleSizeForPdf(A4)).toBe('a4');
    expect(articleSizeForPdf(LETTER)).toBe('letter');
    expect(articleSizeForPdf({ widthPt: 842, heightPt: 595 })).toBe('a4');
  });
});

describe('fitInside', () => {
  const rect = { x: 10, y: 20, width: 1920, height: 1080 };

  it('fills the page edge to edge when the shapes match', () => {
    expect(fitInside(rect, WIDE)).toEqual(rect);
  });

  it('centres a page of another shape, as large as fits, never stretched', () => {
    expect(fitInside(rect, A4)).toEqual({ x: 589, y: 20, width: 763, height: 1080 });
  });

  it('survives a page with no size', () => {
    const box = fitInside(rect, { widthPt: 0, heightPt: 0 });
    expect(box.width).toBeGreaterThanOrEqual(1);
    expect(box.height).toBeGreaterThanOrEqual(1);
  });
});
