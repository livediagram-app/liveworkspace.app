import type { ArticleBlock, ArticleZoneBlock } from '@liveworkspace/article';
import { describe, expect, it } from 'vitest';
import { articleOf } from './articles';
import { figureHtml, pictureSrc, zoneFiguresOf } from './figures';
import { fixturePicture } from './fixture-pictures';
import { fixtureReader } from './fixtures';

// A second A4 page of a row, standing a page and a gap to the right of the first (794 + 96).
const P2 = { x: -397 + 890, y: -561.5 };

const para = (text: string): ArticleBlock => ({ id: text, type: 'paragraph', runs: [{ text }] });
const zoneAt = (
  zid: string,
  page: string,
  x: number,
  y: number,
  w: number,
  h: number,
  look: Partial<ArticleZoneBlock> = {},
): ArticleZoneBlock => ({
  id: zid,
  type: 'zone',
  zone: 'object',
  width: w,
  height: h,
  at: { page, x, y },
  ...look,
});
const image = (eid: string, imageId: string, x: number, y: number, w: number, h: number) => ({
  id: eid,
  type: 'image',
  imageId,
  alt: `About ${imageId}`,
  x,
  y,
  width: w,
  height: h,
});

/** A tab with its pages and elements, its writing the blocks. */
const tabOf = (blocks: ArticleBlock[], elements: object[], pages = ['p1', 'p2']) => ({
  pages: pages.map((id) => ({ id, kind: 'article', flow: 'f' })),
  articles: { f: { blocks } },
  elements,
});

describe('pictures in the writing', () => {
  it('finds each zone of pictures where its page stands, from the page object zones', () => {
    const blocks = [
      para('Before'),
      zoneAt('z1', 'p2', 56, 100, 682, 400),
      zoneAt('z2', 'p2', 56, 600, 300, 200, { wrap: 'right' }),
      zoneAt('z3', 'p2', 56, 900, 682, 240, { zone: 'drawing' }),
    ];
    const elements = [
      image('e1', 'img_full', P2.x + 56, P2.y + 100, 682, 400),
      image('e2', 'img_side', P2.x + 56, P2.y + 600, 300, 200),
      // A row of two in a drawing zone, the right one first in the elements.
      image('e4', 'img_b', P2.x + 56 + 350, P2.y + 910, 320, 220),
      image('e3', 'img_a', P2.x + 56, P2.y + 910, 320, 220),
    ];
    const figures = zoneFiguresOf(tabOf(blocks, elements), { blocks });
    expect(figures.get('z1')).toMatchObject({
      layout: 'full',
      pictures: [{ imageId: 'img_full', alt: 'About img_full', width: 682, height: 400 }],
    });
    expect(figures.get('z2')).toMatchObject({ layout: 'wrap-right', width: 300 });
    expect(figures.get('z3')!.pictures.map((p) => p.imageId)).toEqual(['img_a', 'img_b']);
  });

  it('places the first page from the row when no object zone says where it is', () => {
    const blocks = [zoneAt('z', 'p1', 56, 80, 682, 240, { zone: 'drawing' })];
    const elements = [
      image('a', 'img_a', -397 + 56, -561.5 + 90, 330, 220),
      image('b', 'img_b', -397 + 408, -561.5 + 90, 330, 220),
    ];
    expect(zoneFiguresOf(tabOf(blocks, elements), { blocks }).get('z')?.pictures).toHaveLength(2);
    // A later page has no such place: it is left out.
    const later = [zoneAt('z', 'p2', 56, 80, 682, 240, { zone: 'drawing' })];
    expect(zoneFiguresOf(tabOf(later, elements), { blocks: later }).size).toBe(0);
  });

  it('leaves out a zone holding anything but gallery pictures, and one never laid out', () => {
    const blocks = [
      zoneAt('pic', 'p1', 56, 0, 300, 200),
      zoneAt('chart', 'p1', 56, 300, 300, 200),
      zoneAt('data', 'p1', 56, 600, 300, 200),
      { ...zoneAt('new', 'p1', 0, 0, 300, 200), at: undefined } as ArticleZoneBlock,
    ];
    const o = { x: -397 + 56, y: -561.5 };
    const elements = [
      image('a', 'img_ok', o.x, o.y, 300, 200),
      { id: 'c', type: 'chart', x: o.x, y: o.y + 300, width: 300, height: 200 },
      image('d', 'data:image/png;base64,AAAA', o.x, o.y + 600, 300, 200),
    ];
    const figures = zoneFiguresOf(tabOf(blocks, elements), { blocks });
    expect([...figures.keys()]).toEqual(['pic']);
  });

  it('draws a figure with its width, its shape, its words and its captions, escaped', () => {
    const html = figureHtml(
      {
        layout: 'inset',
        align: 'right',
        width: 420,
        pictures: [
          {
            imageId: 'img_x',
            alt: 'Buns <hot>',
            width: 420,
            height: 300,
            cover: true,
            caption: { title: 'Fresh', subtitle: 'Out at "seven"' },
            credit: { text: 'by Mara', href: 'https://openverse.org/x?a=1&b=2' },
          },
        ],
      },
      (id) => pictureSrc(id, 'doc 1', 'tab'),
    );
    expect(html).toContain('class="zone zone-picture align-right" style="--fig-w:420px"');
    expect(html).toContain('style="aspect-ratio:420/300"');
    expect(html).toContain('src="/api/images/img_x?d=doc%201&amp;t=tab"');
    expect(html).toContain('alt="Buns &lt;hot&gt;"');
    expect(html).toContain('sizes="(max-width: 468px) 100vw, 420px" loading="lazy"');
    expect(html).toContain('class="fit-cover"');
    expect(html).toContain(
      '<figcaption><strong>Fresh</strong> Out at &quot;seven&quot; <span class="credit"><a href="https://openverse.org/x?a=1&amp;b=2" rel="noopener nofollow">by Mara</a></span></figcaption>',
    );
    expect(html).not.toContain('<script');
  });

  it('caps a wrapped figure at half the column and shares a row between its pictures', () => {
    const pic = { imageId: 'i', alt: 'x', width: 500, height: 400, cover: false };
    expect(
      figureHtml({ layout: 'wrap-left', align: 'center', width: 500, pictures: [pic] }, String),
    ).toContain('class="zone zone-picture align-center wrap-left" style="--fig-w:360px"');
    const row = figureHtml(
      { layout: 'full', align: 'center', width: 682, pictures: [pic, { ...pic, imageId: 'j' }] },
      String,
    );
    expect(row).toContain('<span class="pics">');
    expect(row).toContain('sizes="(max-width: 639px) 100vw, (max-width: 768px) 50vw, 360px"');
  });

  it('draws an article with its pictures where the writing places them, the cover once', () => {
    const blocks: ArticleBlock[] = [
      para('Opening words.'),
      zoneAt('z1', 'p1', 56, 100, 682, 400),
      para('Middle words.'),
      zoneAt('z2', 'p1', 56, 600, 300, 200),
    ];
    const o = { x: -397 + 56, y: -561.5 };
    const tab = tabOf(
      blocks,
      [
        image('a', 'img_one', o.x, o.y + 100, 682, 400),
        image('b', 'img_two', o.x, o.y + 600, 300, 200),
      ],
      ['p1'],
    );
    const a = articleOf(
      { id: 'doc1', title: 'Post', createdAt: 1, updatedAt: 2, author: null },
      tab,
      new Set(),
    )!;
    // The first picture is the cover: drawn above the post, not again in the writing.
    expect(a.cover?.src).toBe('/api/images/img_one?d=doc1');
    expect(a.html).not.toContain('img_one');
    expect(a.pictures).toEqual(['/api/images/img_two?d=doc1']);
    expect(a.html.indexOf('Middle words')).toBeLessThan(a.html.indexOf('img_two'));
    expect(a.coverInBody).toBeUndefined();
  });

  it('gives the fixed articles real pictures to serve', async () => {
    const c = await fixtureReader().read({
      kind: 'articles',
      itemId: 'folder_journal',
      folder: true,
    });
    if (c.kind !== 'articles') throw new Error('kind');
    const winter = c.articles.find((a) => a.slug === 'what-we-are-baking-this-winter')!;
    expect(winter.pictures).toHaveLength(3);
    expect(winter.html).toContain('wrap-right');
    const oven = c.articles.find((a) => a.slug === 'meet-the-new-oven')!;
    expect(oven.coverInBody).toBe(true);
    const png = await fixturePicture('fx_rye');
    expect([...png!.slice(0, 4)]).toEqual([137, 80, 78, 71]);
    expect(fixturePicture('nope')).toBeNull();
  });
});
