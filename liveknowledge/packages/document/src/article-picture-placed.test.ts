import { describe, expect, it } from 'vitest';
import { withPictureZonePlaced } from './article-picture-placed';
import { knowledgebasePage } from './knowledgebase-page';
import { KNOWLEDGEBASE_FLOW } from './index';
import { layOutPages } from './page';
import type { ImageElement, Tab } from './index';

// A continuous knowledgebase page with one parked picture zone and its image, as an import writes it.
const parkedTab = (): Tab => {
  const sheet = knowledgebasePage();
  const laid = layOutPages([sheet])[0]!;
  const at = { page: sheet.id, x: -2600, y: 0 };
  const image: ImageElement = {
    id: 'img',
    type: 'image',
    x: laid.rect.x + at.x,
    y: laid.rect.y + at.y,
    width: 300,
    height: 200,
    imageId: 'stored',
  };
  return {
    id: 't',
    name: 'T',
    elements: [image],
    pages: [sheet],
    articles: {
      [KNOWLEDGEBASE_FLOW]: {
        blocks: [
          { id: 'a', type: 'paragraph', runs: [{ text: 'Some words before the picture.' }] },
          { id: 'z', type: 'zone', zone: 'object', width: 300, height: 200, at },
        ],
      },
    },
  };
};

describe('withPictureZonePlaced', () => {
  it('moves a parked zone onto the page, and its picture with it', () => {
    const tab = parkedTab();
    const placed = withPictureZonePlaced(tab, KNOWLEDGEBASE_FLOW, 'z');
    const zone = placed.articles![KNOWLEDGEBASE_FLOW]!.blocks[1] as {
      at: { x: number; y: number };
    };
    const page = layOutPages(placed.pages!)[0]!.rect;
    expect(zone.at.x).toBeGreaterThanOrEqual(0);
    expect(zone.at.y).toBeGreaterThan(0);
    expect(placed.elements[0]).toMatchObject({ x: page.x + zone.at.x, y: page.y + zone.at.y });
  });

  it('changes nothing for no zone, an unknown zone or an unknown article', () => {
    const tab = parkedTab();
    expect(withPictureZonePlaced(tab, KNOWLEDGEBASE_FLOW, [])).toBe(tab);
    expect(withPictureZonePlaced(tab, KNOWLEDGEBASE_FLOW, 'nope')).toBe(tab);
    expect(withPictureZonePlaced(tab, 'elsewhere', 'z')).toBe(tab);
  });
});
