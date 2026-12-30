import { describe, expect, it } from 'vitest';
import { layOutPages, nextPageId, pageFitBox, type Page } from './page';

// Pages mode's pages (docs/specs/007-editor/pages-mode.md "The pages"), beyond the shared ones
// (@liveworkspace/design-model/page.test.ts).
const P = (id: string, orientation: 'portrait' | 'landscape' = 'portrait'): Page => ({
  id,
  orientation,
});

describe('Pages', () => {
  it('frame a page by the page itself, so it fills the screen whatever its shape', () => {
    for (const o of ['portrait', 'landscape'] as const) {
      const page = layOutPages([P('a', o)])[0]!;
      expect(pageFitBox(page)).toEqual(page.rect);
    }
    // With no page, a square of an A4 long side at the origin.
    const box = pageFitBox();
    expect(box.width).toBe(box.height);
    expect(box.x + box.width / 2).toBe(0);
  });

  it('name a new page uniquely, never reusing a page number', () => {
    const pages = [P('page-1'), P('page-2')];
    const id = nextPageId(pages);
    expect(id).toMatch(/^page-[0-9a-f]{8}$/);
    expect(pages.some((p) => p.id === id)).toBe(false);
    // A deleted page-3's id never comes back for the next page (something may still name it).
    expect(nextPageId(pages)).not.toBe('page-3');
  });
});
