// Gallery pictures as zones of an article's writing, read and written as an agent's Markdown names them
// (liveknowledge knowledgebase-for-agents.md "Pictures in a page's Markdown"; livedocuments pages-for-agents.md
// "Pictures in an article's Markdown"). Each product's own tests run these over its layout.
import { describe, expect, it } from 'vitest';
import { ARTICLE_ZONE_MAX, ARTICLE_ZONE_MIN, type ArticleFlow } from './article-flow';
import { articleFromMarkdown } from './article-markdown-io';
import {
  articleMarkdownWithZonePictures,
  articlePictureReader,
  newPictureIds,
  parkedPictureZone,
  pictureNotInGalleryMessage,
  pictureZoneSize,
  withPictureAlts,
  zonePicturesOf,
  type PictureElementLike,
} from './article-pictures';

const A = '3f9c2a71-0b1d-4e5f-8a9b-0c1d2e3f4a5b';
const B = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

const zone = (id: string) => ({
  id,
  type: 'zone' as const,
  zone: 'object' as const,
  width: 100,
  height: 50,
});
const para = (id: string, text: string) => ({ id, type: 'paragraph' as const, runs: [{ text }] });
const img = (id: string, imageId: unknown, extra: object = {}): PictureElementLike => ({
  id,
  type: 'image',
  imageId,
  ...extra,
});

describe('newPictureIds', () => {
  it('names each gallery id outside code once, leaving out those shown and other sources', () => {
    const md = `![a](${A})\n\n![b](${A})\n\n![c](${B})\n\n![d](https://example.com/x.png)\n\n\`\`\`\n![e](${B})\n\`\`\``;
    expect(newPictureIds(md)).toEqual([A, B]);
    expect(newPictureIds(md, [img('e1', A), { id: 'e2', type: 'shape' }])).toEqual([B]);
    expect(newPictureIds('No pictures here.')).toEqual([]);
  });
});

describe('zonePicturesOf and articleMarkdownWithZonePictures', () => {
  const flow: ArticleFlow = {
    blocks: [para('p1', 'Hi'), zone('z1'), zone('z2'), zone('z3'), zone('z4')],
  };
  const elements = [
    img('i1', A, { alt: 'The email' }),
    img('i2', 'images/a.png'),
    { id: 's1', type: 'shape' },
    img('i4', B),
  ];
  const members: Record<string, string[] | null> = {
    z1: ['i1'],
    z2: ['i2'],
    z3: ['s1'],
    z4: ['i4', 's1'],
  };
  const pictures = zonePicturesOf(flow, elements, (z) =>
    members[z.id] ? new Set(members[z.id]) : null,
  );

  it('finds only a zone holding one gallery picture alone, with its description', () => {
    expect([...pictures]).toEqual([['z1', { elementId: 'i1', imageId: A, alt: 'The email' }]]);
    expect(zonePicturesOf({ blocks: [zone('z9')] }, elements, () => null).size).toBe(0);
    const none = zonePicturesOf({ blocks: [zone('z1')] }, [img('i1', A)], () => new Set(['i1']));
    expect(none.get('z1')?.alt).toBe('');
  });

  it('writes those zones as pictures and every other as its zone line', () => {
    const md = articleMarkdownWithZonePictures(flow, pictures);
    expect(md).toContain(`![The email](${A})`);
    expect(md).toContain('[zone z2]');
    expect(articleMarkdownWithZonePictures(flow, new Map())).toContain('[zone z1]');
  });
});

describe('a picture zone', () => {
  it('takes the picture’s size, scaled to the text’s width and a zone’s tallest, never grown', () => {
    expect(pictureZoneSize({ width: 300, height: 200 }, 600)).toEqual({ width: 300, height: 200 });
    expect(pictureZoneSize({ width: 1200, height: 600 }, 600)).toEqual({ width: 600, height: 300 });
    expect(pictureZoneSize({ width: 100, height: 9000 }, 600).height).toBe(ARTICLE_ZONE_MAX);
    expect(pictureZoneSize({ width: 2, height: 2 }, 600).width).toBe(ARTICLE_ZONE_MIN);
  });

  it('is parked beside the page in its slot, its picture exactly there', () => {
    const page = { id: 'pg1', rect: { x: 10, y: 20 } };
    const one = parkedPictureZone(
      page,
      600,
      { imageId: A, width: 300, height: 200, alt: 'x' },
      { block: 'z', element: 'e' },
      0,
    );
    const two = parkedPictureZone(
      page,
      600,
      { imageId: B, width: 300, height: 200 },
      { block: 'y', element: 'f' },
      1,
    );
    expect(one.zone).toMatchObject({
      id: 'z',
      zone: 'object',
      width: 300,
      height: 200,
      at: { page: 'pg1', y: 0 },
    });
    expect(one.image).toMatchObject({
      id: 'e',
      imageId: A,
      alt: 'x',
      x: 10 + one.zone.at!.x,
      y: 20,
    });
    expect(two.zone.at!.y).toBeGreaterThan(one.zone.at!.y + one.zone.height);
    expect('alt' in two.image).toBe(false);
  });
});

describe('articlePictureReader', () => {
  type T = { elements: PictureElementLike[] };
  const placer = (tab: T, picture: { imageId: string }, block: string, slot: number) => ({
    zone: { ...zone(block), at: { page: 'p', x: 0, y: slot } },
    tab: { elements: [...tab.elements, img(`el-${block}`, picture.imageId)] },
  });

  it('places a sized picture, keeps a shown one, and names the first it cannot size', () => {
    const doc: ArticleFlow = { blocks: [zone('z1')] };
    const tab: T = { elements: [img('i1', A, { naturalWidth: 40, naturalHeight: 30 })] };
    const reading = articlePictureReader({
      tab,
      doc,
      sizes: new Map([[B, { width: 10, height: 10 }]]),
      shown: new Map([['z1', { elementId: 'i1', imageId: A, alt: '' }]]),
      place: placer,
    });
    const read = articleFromMarkdown(
      `![Kept](${A})\n\n![New](${B})\n\n![Again](${A})\n\n![x](${'1'.repeat(8)}-0000-4000-8000-000000000000)`,
      doc,
      {
        picture: reading.reader,
      },
    );
    expect('blocks' in read && read.blocks.map((b) => b.type)).toEqual([
      'zone',
      'zone',
      'zone',
      'paragraph',
    ]);
    expect(reading.alts.get('i1')).toBe('Kept');
    // The second A is sized from the page, as no zone of its own is left to keep.
    expect(reading.made).toHaveLength(2);
    expect(reading.tab().elements).toHaveLength(3);
    expect(reading.missing()).toBe('11111111-0000-4000-8000-000000000000');
    expect(reading.nextSlot()).toBe(3);
  });

  it('sizes nothing from a picture shown with no natural size, and places one with no alt without one', () => {
    const reading = articlePictureReader({
      tab: { elements: [img('i1', A, { naturalWidth: 0, naturalHeight: 30 })] },
      doc: { blocks: [] },
      sizes: new Map([[B, { width: 10, height: 10 }]]),
      shown: new Map(),
      place: (tab, picture, block, slot) => {
        expect('alt' in picture).toBe(false);
        return placer(tab, picture, block, slot);
      },
    });
    articleFromMarkdown(`![](${B})\n\n![x](${A})`, undefined, { picture: reading.reader });
    expect(reading.made).toHaveLength(1);
    expect(reading.missing()).toBe(A);
  });

  it('refuses in the words every product answers', () => {
    expect(pictureNotInGalleryMessage(A)).toContain(`"${A}"`);
    expect(pictureNotInGalleryMessage(A)).toContain('list_images');
  });
});

describe('withPictureAlts', () => {
  it('sets, changes and removes descriptions on pictures alone, unchanged elements kept as they were', () => {
    const elements = [
      img('i1', A),
      img('i2', B, { alt: 'Old' }),
      img('i3', B, { alt: 'Gone' }),
      { id: 's', type: 'shape' },
    ];
    const out = withPictureAlts(
      elements,
      new Map([
        ['i1', ' New '],
        ['i2', 'Old'],
        ['i3', ''],
        ['s', 'x'],
      ]),
    );
    expect(out[0]).toMatchObject({ alt: 'New' });
    expect(out[1]).toBe(elements[1]);
    expect('alt' in out[2]!).toBe(false);
    expect(out[3]).toBe(elements[3]);
    expect(withPictureAlts(elements, new Map())).toBe(elements);
    expect(withPictureAlts(elements, new Map([['i2', 'Old']]))).toBe(elements);
  });
});
