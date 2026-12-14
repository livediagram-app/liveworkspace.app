import { describe, expect, it } from 'vitest';
import { sentEmbedBelow } from './article-sent-embed';
import { layOutPages, type Page } from './page';
import type { Element } from './index';

// docs/specs/030-knowledgebase/links-and-embeds.md "What a send made": a second send of the same words to the same file
// adds no second embed when the block after them already embeds it.
const pages: Page[] = [{ id: 'd1', orientation: 'portrait', kind: 'article', flow: 'f' }];
const p1 = layOutPages(pages)[0]!.rect;
const embedOf = (id: string, itemId: string, x: number, y: number) =>
  ({
    id,
    type: 'video',
    embedProvider: 'live',
    liveItem: { app: 'livediagram', itemId },
    liveName: 'Flow',
    x,
    y,
    width: 200,
    height: 150,
  }) as Element;
const para = (id: string) => ({ id, type: 'paragraph' as const, runs: [{ text: id }] });
const zone = (id: string, at?: { page: string; x: number; y: number }) => ({
  id,
  type: 'zone' as const,
  zone: 'object' as const,
  width: 200,
  height: 150,
  ...(at ? { at } : {}),
});
const tabOf = (blocks: unknown[], elements: Element[]) => ({
  elements,
  pages,
  articles: { f: { blocks } },
});

describe('sentEmbedBelow', () => {
  const inZone = embedOf('e1', 'D', p1.x + 100, p1.y + 100);
  const blocks = [para('a'), zone('z', { page: 'd1', x: 100, y: 100 }), para('b')];

  it('finds an embed of the item in the zone right after the block', () => {
    expect(sentEmbedBelow(tabOf(blocks, [inZone]), 'f', 'a', 'D')).toBe(true);
  });

  it('is false for another item, a block that is not a zone, the last block or no such block', () => {
    const tab = tabOf(blocks, [inZone]);
    expect(sentEmbedBelow(tab, 'f', 'a', 'OTHER')).toBe(false);
    expect(sentEmbedBelow(tab, 'f', 'z', 'D')).toBe(false);
    expect(sentEmbedBelow(tab, 'f', 'b', 'D')).toBe(false);
    expect(sentEmbedBelow(tab, 'f', 'nope', 'D')).toBe(false);
    expect(sentEmbedBelow(tab, 'g', 'a', 'D')).toBe(false);
  });

  it('is false for a zone not yet laid out, or an embed outside it', () => {
    expect(sentEmbedBelow(tabOf([para('a'), zone('z')], [inZone]), 'f', 'a', 'D')).toBe(false);
    const away = embedOf('e2', 'D', p1.x + 500, p1.y + 600);
    expect(sentEmbedBelow(tabOf(blocks, [away]), 'f', 'a', 'D')).toBe(false);
  });
});
