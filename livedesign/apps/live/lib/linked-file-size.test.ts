import { describe, expect, it } from 'vitest';
import { layOutPages, pagesOf, type Tab } from '@livedesign/design';
import { linkedFilePageScale, linkedFileSize } from '@liveworkspace/element-model/linked-file';
import { linkedFileSizeOn } from './linked-file-size';

// linked-files.md "The size it lands at": in step with the page under it, its own size on none.
const photo = { id: 'f', name: 'Roof.jpg', group: 'image', width: 4000, height: 3000 } as const;
const tab = { id: 't', name: 'T', elements: [], pages: [{ id: 'p1' }] } as unknown as Tab;

describe('linkedFileSizeOn', () => {
  it('follows the page it lands on', () => {
    const { rect } = layOutPages(pagesOf(tab))[0]!;
    const size = linkedFileSizeOn(tab, photo, { x: rect.x + 5, y: rect.y + 5 });
    expect(size).toEqual(linkedFileSize(photo, linkedFilePageScale(rect.width)));
    expect(size.width / size.height).toBeCloseTo(4 / 3, 1);
    expect(size.width).toBeLessThanOrEqual(rect.width);
  });

  it('is its plain size off every page, and on a tab with none', () => {
    expect(linkedFileSizeOn(tab, photo, { x: -1e6, y: -1e6 })).toEqual(linkedFileSize(photo));
    expect(linkedFileSizeOn({ ...tab, pages: undefined }, photo, { x: 0, y: 0 })).toEqual(
      linkedFileSize(photo),
    );
  });
});
