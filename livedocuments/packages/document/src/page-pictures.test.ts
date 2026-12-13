// An article's pictures as an agent's Markdown names them (docs/specs/024-agents/pages-for-agents.md "Pictures in an
// article's Markdown").
import { describe, expect, it } from 'vitest';
import type { ArticleFlow } from '@liveworkspace/article/article-flow';
import { articleMarkdownWithPictures, zonePictures } from './page-pictures';
import {
  isGalleryPictureSrc,
  isPictureUrlSrc,
} from '@liveworkspace/article/article-markdown-pictures';
import { layOutPages, pagesOf } from './page';
import type { Element, Page, Tab } from './index';

const ID = '3f9c2a71-0b1d-4e5f-8a9b-0c1d2e3f4a5b';

const pages: Page[] = [{ id: 'pg1', orientation: 'portrait', kind: 'article', flow: 'art' }];
// Where the page stands on the canvas: a zone's `at` is from its corner.
const origin = layOutPages(pagesOf({ pages }))[0]!.rect;

const image = (id: string, x: number, imageId: string | null, alt?: string): Element => ({
  id,
  type: 'image',
  x: origin.x + x,
  y: origin.y,
  width: 100,
  height: 50,
  imageId,
  ...(alt !== undefined ? { alt } : {}),
});

const zone = (id: string, x: number) => ({
  id,
  type: 'zone' as const,
  zone: 'object' as const,
  width: 100,
  height: 50,
  at: { page: 'pg1', x, y: 0 },
});

const flow: ArticleFlow = {
  blocks: [
    { id: 'p', type: 'paragraph', runs: [{ text: 'Hello' }] },
    zone('z-pic', 0),
    zone('z-two', 400),
    zone('z-none', 800),
    zone('z-path', 1200),
    { id: 'z-unplaced', type: 'zone', zone: 'object', width: 10, height: 10 },
  ],
};

const tab: Pick<Tab, 'elements' | 'pages'> = {
  pages,
  elements: [
    image('e1', 0, ID, 'The welcome email'),
    image('e2', 400, ID),
    image('e3', 420, ID),
    image('e4', 1200, 'data:image/png;base64,AAAA'),
  ],
};

describe('page pictures', () => {
  it('tells a gallery id and a fetchable address from other sources', () => {
    expect(isGalleryPictureSrc(ID)).toBe(true);
    expect(isGalleryPictureSrc('images/a.png')).toBe(false);
    expect(isPictureUrlSrc('https://example.com/a.png')).toBe(true);
    expect(isPictureUrlSrc('http://example.com/a.png')).toBe(false);
  });

  it('finds the zones holding one gallery picture and nothing else', () => {
    const found = zonePictures(tab, flow);
    expect([...found.keys()]).toEqual(['z-pic']);
    expect(found.get('z-pic')).toEqual({ elementId: 'e1', imageId: ID, alt: 'The welcome email' });
    expect(zonePictures(tab, { blocks: [] }).size).toBe(0);
  });

  it('writes a picture zone as a picture and every other zone as its line', () => {
    const md = articleMarkdownWithPictures(tab, flow);
    expect(md).toBe(
      [
        'Hello',
        '',
        `![The welcome email](${ID})`,
        '',
        '[zone z-two]',
        '',
        '[zone z-none]',
        '',
        '[zone z-path]',
        '',
        '[zone z-unplaced]',
        '',
      ].join('\n'),
    );
  });

  it('writes a picture with no description as an empty alt', () => {
    const plain = { ...tab, elements: [image('e1', 0, ID)] };
    expect(articleMarkdownWithPictures(plain, { blocks: [zone('z-pic', 0)] })).toBe(`![](${ID})\n`);
  });
});
