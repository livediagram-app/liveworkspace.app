import { describe, expect, it } from 'vitest';
import {
  CONTINUOUS_PAGE_WIDTH,
  isBoxed,
  type ArticleBlock,
  type ArticleZoneBlock,
  type Tab,
} from '@liveknowledge/document';
import {
  withPastedZones,
  zoneContents,
} from '@liveworkspace/document-editor/lib/article/zone-paste';
import { ZONE_MODEL } from '@/lib/article/article-zone-model';
import { liftViewTabs, lowerViewTabs, storedPageTab } from './page-view-lens';

// A drawing copied and pasted in a window too narrow for the page (docs/specs/007-editor/blueprints/article-pages.md
// "Zones on the clipboard"): the stored page gets it at its real size, clear of what else stands on it.
const words = (id: string): ArticleBlock => ({ id, type: 'paragraph', runs: [{ text: id }] });
const zone: ArticleZoneBlock = {
  id: 'z1',
  type: 'zone',
  zone: 'drawing',
  width: 960,
  height: 300,
  at: { page: 'p1', x: 48, y: 200 },
};
const real: Tab = {
  id: 't1',
  name: 'On-Call',
  // The page's left edge is at -428 (CONTINUOUS_PAGE_LEFT) and its column's at -380.
  elements: [
    {
      id: 'sq',
      type: 'shape',
      shape: 'square',
      x: -300,
      y: 250,
      width: 200,
      height: 100,
    },
  ],
  pages: [
    {
      id: 'p1',
      orientation: 'portrait',
      kind: 'article',
      flow: 'f',
      size: 'fit',
      fit: { width: CONTINUOUS_PAGE_WIDTH, height: 1200 },
    },
  ],
  articles: { f: { blocks: [words('a'), zone, words('b')] } },
};
const view = { room: 350, layouts: new Map() };

describe('a drawing pasted in a narrow window', () => {
  it('keeps its real size and stands apart from the one it was copied from', () => {
    const lifted = liftViewTabs([real], 't1', view);
    const lens = lifted[0]!;
    expect(lens).not.toBe(real);
    expect(storedPageTab(lens)).toBe(real);
    expect(storedPageTab(real)).toBe(real);
    const held = zoneContents(storedPageTab(lens), 'f', 'z1', ZONE_MODEL)!;
    expect(held.copy.box).toMatchObject({ width: 960, height: 300 });

    const drawn = ZONE_MODEL.articlesOf(lens).f!.blocks[1] as ArticleZoneBlock;
    expect(drawn.width).toBeLessThan(400);
    const pasted: ArticleZoneBlock = { ...zone, id: 'new' };
    delete pasted.at;
    const copy = { ...held.elements[0]!, id: 'copy' };
    const boxes = [ZONE_MODEL.zoneBox(real, 'f', zone)!, ZONE_MODEL.zoneBox(lens, 'f', drawn)!];
    const mapped = [
      withPastedZones(
        lens,
        'f',
        {
          blocks: [words('a'), pasted, drawn, words('b')],
          // The writing puts it just where the first was drawn, that one moved down under it.
          places: [
            { id: 'new', index: 0, x: 48, y: 200 },
            { id: 'z1', index: 0, x: 48, y: 520 },
          ],
          gone: [],
        },
        [{ id: 'new', copy: held.copy, scale: 1, elements: [copy] }],
        ZONE_MODEL,
        boxes,
      ),
    ];
    const stored = lowerViewTabs([real], lifted, mapped, 't1')[0]!;
    const zones = ZONE_MODEL.articlesOf(stored).f!.blocks.filter((b) => b.type === 'zone');
    expect(zones.map((z) => [z.id, z.width])).toEqual([
      ['new', 960],
      ['z1', 960],
    ]);
    const inside = zones.map((z) => [
      ...ZONE_MODEL.zoneMemberIds(stored.elements, ZONE_MODEL.zoneBox(stored, 'f', z)!),
    ]);
    expect(inside).toEqual([['copy'], ['sq']]);
    expect(stored.elements.map((e) => isBoxed(e) && e.width)).toEqual([200, 200]);
    // Drawn again in the narrow window, each still holds its own.
    const again = liftViewTabs([stored], 't1', view)[0]!;
    const zonesAgain = ZONE_MODEL.articlesOf(again).f!.blocks.filter((b) => b.type === 'zone');
    expect(
      zonesAgain.map((z) => [
        ...ZONE_MODEL.zoneMemberIds(again.elements, ZONE_MODEL.zoneBox(again, 'f', z)!),
      ]),
    ).toEqual([['copy'], ['sq']]);
  });
});
