import { describe, expect, it } from 'vitest';
import {
  createVideo,
  layOutPages,
  zonePlanFor,
  type ArticleBlock,
  type Element,
  type Tab,
} from '@liveknowledge/document';
import { withSentEmbedStored, type DrawnLanding, type MakeEmbed } from './sent-embed-stored';

// docs/specs/030-knowledgebase/links-and-embeds.md "What a send made": on a page drawn through the narrow view, the
// send's embed is written in the page's stored places, everything below it moved down by what it takes.
const make: MakeEmbed = (width, height) => {
  const el = { ...createVideo(0, 0, 'live'), id: 'new', width, height: (width * 3) / 4 } as Element;
  return { el, plan: zonePlanFor([el], [el], width, height) };
};
type Zone = Extract<ArticleBlock, { type: 'zone' }>;
const box = (y: number) => ({ x: -380, y, width: 760, height: 570 });
const PAGE = {
  id: 'page-1',
  orientation: 'portrait',
  kind: 'article',
  flow: 'a',
  size: 'fit',
  fit: { width: 856, height: 1200 },
};

function tabWith(blocks: unknown[], elements: Element[]): Tab {
  return {
    id: 't',
    name: 'Page',
    elements,
    pages: [PAGE],
    articles: { a: { blocks } },
  } as unknown as Tab;
}
const zone = (id: string, y: number): Zone => ({
  id,
  type: 'zone',
  zone: 'object',
  width: 760,
  height: 570,
  at: { page: 'page-1', x: 48, y },
});
const para = (id: string) => ({ id, type: 'paragraph', runs: [{ text: id }] });
const embed = (id: string, y: number) =>
  ({ id, type: 'video', embedProvider: 'live', ...box(y) }) as unknown as Element;

describe('withSentEmbedStored', () => {
  it('puts the zone in under the block and moves every later zone, its embed and the page down', () => {
    const tab = tabWith([para('p0'), para('p1'), zone('z0', 288), para('p2')], [embed('e0', 288)]);
    // Drawn here: the new zone under p0 at 246, 520 px tall with 40 of room, the old zone pushed to 898.
    const landed: DrawnLanding = {
      id: 'z1',
      index: 0,
      x: 48,
      y: 246,
      zones: [
        { id: 'z1', index: 0, x: 48, y: 246, height: 520 },
        { id: 'z0', index: 0, x: 48, y: 898, height: 520 },
      ],
      grown: 560,
    };
    const out = withSentEmbedStored(tab, 'a', 'p0', landed, make);
    const blocks = (out.articles as { a: { blocks: ArticleBlock[] } }).a.blocks;
    expect(blocks.map((b) => b.id)).toEqual(['p0', 'z1', 'p1', 'z0', 'p2']);
    const added = blocks[1] as Zone;
    expect(added).toMatchObject({ roomAbove: true, align: 'left', at: { page: 'page-1', y: 246 } });
    // Moved by the stored zone's height and the room, so it stands clear of the new one.
    const shift = added.height + 40;
    expect((blocks[3] as Zone).at!.y).toBe(288 + shift);
    const moved = out.elements.find((e) => e.id === 'e0') as Element & { y: number };
    expect(moved.y).toBe(288 + shift);
    // The new embed stands in its own zone, sized for the stored column.
    const page = layOutPages(out.pages as never)[0]!.rect;
    const made = out.elements.find((e) => e.id === 'new') as Element & { y: number; width: number };
    expect(made.y).toBeGreaterThanOrEqual(page.y + 246);
    expect(made.width).toBe(added.width);
    expect((out.pages as { fit: { height: number } }[])[0]!.fit.height).toBe(1200 + shift);
  });

  it('places the zone by the nearest zone above it, stored less drawn', () => {
    const tab = tabWith(
      [para('p0'), zone('z0', 300), para('p1'), zone('z9', 1500), para('p2')],
      [embed('e0', 300), embed('e9', 1500)],
    );
    const landed: DrawnLanding = {
      id: 'z1',
      index: 0,
      x: 48,
      y: 900,
      zones: [
        { id: 'z0', index: 0, x: 48, y: 250, height: 520 },
        { id: 'z1', index: 0, x: 48, y: 900, height: 520 },
        { id: 'z9', index: 0, x: 48, y: 1500, height: 520 },
      ],
      grown: 560,
    };
    const out = withSentEmbedStored(tab, 'a', 'p1', landed, make);
    const blocks = (out.articles as { a: { blocks: ArticleBlock[] } }).a.blocks as Zone[];
    // Drawn 50 above its stored place, so the new zone is stored 50 below where it is drawn.
    expect(blocks.find((b) => b.id === 'z1')!.at!.y).toBe(950);
    // The zone above stays; the one below moves, and never onto the new one.
    expect(blocks.find((b) => b.id === 'z0')!.at!.y).toBe(300);
    const z1 = blocks.find((b) => b.id === 'z1')!;
    expect(blocks.find((b) => b.id === 'z9')!.at!.y).toBeGreaterThanOrEqual(950 + z1.height + 40);
    expect((out.elements.find((e) => e.id === 'e0') as Element & { y: number }).y).toBe(300);
  });

  it('leaves the tab as it is without the article or the block', () => {
    const tab = tabWith([para('p0')], []);
    const landed: DrawnLanding = { id: 'z1', index: 0, x: 48, y: 100, zones: [], grown: 0 };
    expect(withSentEmbedStored(tab, 'a', 'gone', landed, make)).toBe(tab);
    expect(withSentEmbedStored(tab, 'b', 'p0', landed, make)).toBe(tab);
  });

  it('adds the embed with no growth and no later zone, on a page that is not continuous', () => {
    const tab = {
      ...tabWith([para('p0')], []),
      pages: [{ id: 'page-1', orientation: 'portrait', kind: 'article', flow: 'a' }],
    } as unknown as Tab;
    const landed: DrawnLanding = { id: 'z1', index: 0, x: 48, y: 100, zones: [], grown: 0 };
    const out = withSentEmbedStored(tab, 'a', 'p0', landed, make);
    expect(out.elements.map((e) => e.id)).toEqual(['new']);
    expect(out.pages).toEqual(tab.pages);
  });
});
