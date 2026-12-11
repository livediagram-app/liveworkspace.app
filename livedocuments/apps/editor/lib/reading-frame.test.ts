import { describe, expect, it } from 'vitest';
import { computeReadingFrame, READING_TOP_ROOM } from './reading-frame';

describe('computeReadingFrame', () => {
  const rect = { width: 1000, height: 800 };
  it('fills the width up to 100%, with room above for the toolbar', () => {
    const page = { x: -397, y: -561.5, width: 794, height: 1123 };
    const { zoom, offset } = computeReadingFrame(rect, page, 0);
    expect(zoom).toBe(1);
    // The page's top lands READING_TOP_ROOM px down the canvas.
    const screenTop = rect.height / 2 + (page.y + offset.y - rect.height / 2) * zoom;
    expect(screenTop).toBeCloseTo(READING_TOP_ROOM);
  });
  it('centres a page that fits in the room below', () => {
    const page = { x: 0, y: 0, width: 2000, height: 400 };
    const { zoom, offset } = computeReadingFrame(rect, page, 0);
    expect(zoom).toBeCloseTo(0.468);
    const screenTop = rect.height / 2 + (page.y + offset.y - rect.height / 2) * zoom;
    expect(screenTop).toBeGreaterThan(READING_TOP_ROOM);
  });
  it('fills the width with the text column while the page still fits the screen', () => {
    const phone = { width: 390, height: 700 };
    // Narrow margins (48): the column fills the screen less 32 px a side, the page inside it.
    const page = { x: 0, y: 0, width: 794, height: 1123 };
    const narrow = computeReadingFrame(phone, page, 0, 48);
    expect(narrow.zoom).toBeCloseTo((390 - 64) / (794 - 96));
    expect(page.width * narrow.zoom).toBeLessThanOrEqual(374);
  });
  it('never puts the page past the screen sides, so its title bar and margin notes show', () => {
    const phone = { width: 390, height: 700 };
    const page = { x: 0, y: 0, width: 794, height: 1123 };
    for (const margin of [96, 144]) {
      const { zoom, offset } = computeReadingFrame(phone, page, 0, margin);
      expect(zoom).toBeCloseTo(374 / 794);
      const left = phone.width / 2 + (page.x + offset.x - phone.width / 2) * zoom;
      expect(left).toBeCloseTo(8);
      expect(left + page.width * zoom).toBeCloseTo(382);
    }
  });
});
