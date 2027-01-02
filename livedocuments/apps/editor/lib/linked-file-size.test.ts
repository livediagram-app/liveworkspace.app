import { describe, expect, it } from 'vitest';
import { layOutPages, pageContentBox, pagesOf, type Tab } from '@livedocuments/document';
import { linkedFilePageScale, linkedFileSize } from '@liveworkspace/element-model/linked-file';
import { articleTextBox } from './article/article-flow-geometry';
import { articleCaretSpot, linkedFileSizeOn } from './linked-file-size';

// linked-files.md "The size it lands at": the writing's width in an article, in step with a slide, plain on neither.
const photo = { id: 'f', name: 'Roof.jpg', group: 'image', width: 4000, height: 3000 } as const;
const tabOf = (page: object) =>
  ({ id: 't', name: 'T', elements: [], pages: [{ id: 'p1', ...page }] }) as unknown as Tab;

describe('linkedFileSizeOn', () => {
  it('fills the width of the writing in an article', () => {
    const tab = {
      ...tabOf({ orientation: 'portrait', kind: 'article', flow: 'p1' }),
      articles: { p1: {} },
    } as unknown as Tab;
    const pages = layOutPages(pagesOf(tab));
    const { rect } = pages[0]!;
    const size = linkedFileSizeOn(tab, photo, { x: rect.x + 50, y: rect.y + 50 });
    expect(pages[0]).toMatchObject({ kind: 'article', flow: 'p1' });
    const text = articleTextBox(pages, 'p1', undefined);
    expect(size.width).toBe(Math.round(text.width));
    expect(size.width / size.height).toBeCloseTo(4 / 3, 1);
  });

  it('follows a page that is not an article', () => {
    const tab = tabOf({});
    const page = layOutPages(pagesOf(tab))[0]!;
    const size = linkedFileSizeOn(tab, photo, { x: page.rect.x + 50, y: page.rect.y + 50 });
    expect(size).toEqual(linkedFileSize(photo, linkedFilePageScale(pageContentBox(page).width)));
  });

  it('is its plain size off every page, and on a tab with none', () => {
    const plain = linkedFileSize(photo);
    expect(linkedFileSizeOn(tabOf({}), photo, { x: -1e6, y: -1e6 })).toEqual(plain);
    expect(linkedFileSizeOn({ ...tabOf({}), pages: undefined }, photo, { x: 0, y: 0 })).toEqual(
      plain,
    );
  });

  it('has no caret to go to while nothing is being written', () => {
    expect(articleCaretSpot()).toBeNull();
  });
});
