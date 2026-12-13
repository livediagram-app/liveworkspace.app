import { describe, expect, it } from 'vitest';
import { layOutPages, pageContentBox } from './page-layout';
import { pagesOf } from './page';
import { textRoomOf } from './text-room';

// docs/specs/008-canvas/canvas-and-palette.md "It keeps to its room" (Work Tracker 1768).
describe('textRoomOf', () => {
  it("is every element's box, each page and its content box, with no arrow", () => {
    const tab = { pages: [{ id: 'p1', orientation: 'portrait' }] };
    const els = [
      { id: 'a', type: 'text', x: 1, y: 2, width: 3, height: 4 },
      { id: 'arrow', type: 'arrow', from: 'a', to: 'a' },
    ];
    const pages = layOutPages(pagesOf(tab));
    expect(pages).toHaveLength(1);
    expect(textRoomOf(tab, els)).toEqual([
      { id: 'a', x: 1, y: 2, width: 3, height: 4 },
      pages[0]!.rect,
      pageContentBox(pages[0]!),
    ]);
  });
});
