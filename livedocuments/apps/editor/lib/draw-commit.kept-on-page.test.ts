import { layOutPages, pageContentBox, pagesOf, type Tab } from '@livedocuments/document';
import { describe, expect, it } from 'vitest';
import { buildDrawnBoxed, keptOnPage } from './draw-commit';

// docs/specs/008-canvas/canvas-and-palette.md "Text element" "Kept on its page": a text dropped near an infographic
// page's left edge hung off it, the page clip hiding its start.
const sheet = {
  id: 't',
  elements: [],
  pages: [{ id: 'p1', orientation: 'portrait' }],
} as unknown as Tab;
const [page] = layOutPages(pagesOf(sheet));
const content = pageContentBox(page!);
const r = page!.rect;

describe('keptOnPage', () => {
  it('moves a box hanging off the left edge in to the margin, its size and height kept', () => {
    const box = { x: r.x - 60, y: r.y + 200, width: 240, height: 40 };
    expect(keptOnPage(box, sheet, { x: r.x + 10, y: r.y + 220 })).toEqual({
      ...box,
      x: content.x,
    });
  });

  it('moves a box off the right and bottom edges back in', () => {
    const box = { x: r.x + r.width - 50, y: r.y + r.height - 10, width: 200, height: 40 };
    const kept = keptOnPage(box, sheet, { x: r.x + r.width - 5, y: r.y + r.height - 5 });
    expect(kept.x + kept.width).toBe(content.x + content.width);
    expect(kept.y + kept.height).toBe(content.y + content.height);
  });

  it('uses the whole page for a box wider than the margins leave, its start in when wider than the page', () => {
    const wide = { x: r.x - 5, y: r.y + 100, width: content.width + 10, height: 40 };
    expect(keptOnPage(wide, sheet, { x: r.x + 5, y: r.y + 110 }).x).toBe(r.x);
    const huge = { x: r.x - 100, y: r.y + 100, width: r.width + 200, height: 40 };
    expect(keptOnPage(huge, sheet, { x: r.x + 5, y: r.y + 110 }).x).toBe(r.x);
  });

  it('leaves a box already inside, one off every page, and a tab without pages alone', () => {
    const inside = { x: content.x + 10, y: content.y + 10, width: 100, height: 40 };
    expect(keptOnPage(inside, sheet, { x: content.x + 20, y: content.y + 20 })).toBe(inside);
    const off = { x: r.x - 500, y: r.y, width: 100, height: 40 };
    expect(keptOnPage(off, sheet, { x: r.x - 450, y: r.y + 10 })).toBe(off);
    expect(keptOnPage(off, { pages: undefined }, { x: 0, y: 0 })).toBe(off);
  });

  it('keeps a text tapped by the left edge with T on the page', () => {
    const at = { x: r.x + 4, y: r.y + 300 };
    const text = buildDrawnBoxed({ type: 'text' }, at.x, at.y, at.x, at.y, null, sheet);
    expect(text.x).toBeGreaterThanOrEqual(content.x);
    expect(text.x + text.width).toBeLessThanOrEqual(content.x + content.width);
  });
});
