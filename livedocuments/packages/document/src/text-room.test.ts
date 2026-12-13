import { describe, expect, it } from 'vitest';
import { layOutPages, pageContentBox } from './page-layout';
import { pagesOf } from './page';
import { textRoomOf } from './text-room';

// docs/specs/008-canvas/canvas-and-palette.md "It keeps to its room" (Work Tracker 1768).
describe('textRoomOf', () => {
  it("is every element's box and each page's content box, with no arrow", () => {
    const tab = { pages: [{ id: 'p1', orientation: 'portrait' }] };
    const els = [
      { id: 'a', type: 'text', x: 1, y: 2, width: 3, height: 4 },
      { id: 'arrow', type: 'arrow', from: 'a', to: 'a' },
    ];
    const content = layOutPages(pagesOf(tab)).map(pageContentBox);
    expect(textRoomOf(tab, els)).toEqual([
      { id: 'a', x: 1, y: 2, width: 3, height: 4 },
      ...content,
    ]);
    expect(content).toHaveLength(1);
  });
});
