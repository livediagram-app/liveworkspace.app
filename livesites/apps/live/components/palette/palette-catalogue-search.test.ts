// The Toolbar strip's Search over Icons and Stickers
// (docs/specs/007-editor/toolbar-layout.md "Search: every element type").
import { beforeAll, describe, expect, it } from 'vitest';
import type { Element } from '@livesites/design';
import { ensureIconCatalogs } from '@liveworkspace/workbench/lib/icon-registry';
import { getLineArtIconCatalog } from '@liveworkspace/workbench/lib/icons';
import { getStickerCatalog } from '@liveworkspace/workbench/lib/stickers';
import { CATALOGUE_MATCH_LIMIT, searchCatalogueTiles } from './palette-catalogue-search';
import type { PaletteTileDef } from './palette-tile-defs';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

beforeAll(async () => {
  await ensureIconCatalogs();
});

const ids = (tiles: PaletteTileDef[]) => tiles.map((t) => t.id);
const from = (tiles: PaletteTileDef[], prefix: string) =>
  ids(tiles).filter((id) => id.startsWith(prefix));
const el = (e: Record<string, unknown>) =>
  ({ id: 'x', x: 0, y: 0, width: 1, height: 1, type: 'shape', ...e }) as unknown as Element;

describe('searchCatalogueTiles', () => {
  it("finds icons, Tech marks and stickers, the Icons category's sides (Work Tracker 1910)", () => {
    const pages = searchCatalogueTiles({ query: 'database', mode: 'pages' });
    expect(from(pages, 'icon:').length).toBeGreaterThan(0);
    expect(from(pages, 'tech:').length).toBeGreaterThan(0);
    const sticker = getStickerCatalog()[0]!;
    expect(ids(searchCatalogueTiles({ query: sticker.label, mode: 'pages' }))).toContain(
      `sticker:${sticker.id}`,
    );
  });

  // A wireframe's Icons has all four sides, as every palette's (Work Tracker 1910).
  it("searches every side of the page kind's Icons, a wireframe's too", () => {
    const sticker = getStickerCatalog()[0]!;
    const wireframe = searchCatalogueTiles({
      query: sticker.label,
      mode: 'pages',
      pagesKind: 'wireframe',
    });
    expect(from(wireframe, 'sticker:')).toEqual([`sticker:${sticker.id}`]);
    expect(
      from(
        searchCatalogueTiles({ query: 'database', mode: 'pages', pagesKind: 'wireframe' }),
        'icon:',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('caps each catalogue, best match first', () => {
    const found = searchCatalogueTiles({ query: 'e', mode: 'pages' });
    for (const prefix of ['icon:', 'tech:', 'sticker:']) {
      expect(from(found, prefix).length).toBeLessThanOrEqual(CATALOGUE_MATCH_LIMIT);
    }
    const first = getLineArtIconCatalog()[0]!;
    // An exact name ranks first.
    expect(ids(searchCatalogueTiles({ query: first.label, mode: 'pages' }))[0]).toBe(
      `icon:${first.id}`,
    );
  });

  it('lists the entries on the tab before anything is typed', () => {
    const icon = getLineArtIconCatalog()[0]!;
    const sticker = getStickerCatalog()[0]!;
    const onTab = searchCatalogueTiles({
      query: '',
      mode: 'pages',
      tabElements: [
        el({ shape: 'icon', iconId: icon.id }),
        // A Tech mark already on the tab: the Icons category's Tech side holds it.
        el({ shape: 'icon', iconId: 'aws-s3' }),
        el({ shape: 'sticker', stickerId: sticker.id }),
        el({ shape: 'square' }),
      ],
    });
    expect(ids(onTab).sort()).toEqual(
      [`icon:${icon.id}`, 'tech:aws-s3', `sticker:${sticker.id}`].sort(),
    );
  });

  it('lists nothing before typing on a tab with no catalogue entries', () => {
    expect(searchCatalogueTiles({ query: ' ', mode: 'pages' })).toEqual([]);
  });

  it('searches every catalogue well inside a keystroke budget', () => {
    const start = cpuNowMs();
    for (let i = 0; i < 20; i++) searchCatalogueTiles({ query: 'e', mode: 'pages' });
    // A query matching most of every catalogue; a keystroke runs one.
    expect((cpuNowMs() - start) / 20).toBeLessThan(cpuBudgetMs(16));
  });

  it('lists nothing until the catalogues have loaded', () => {
    expect(searchCatalogueTiles({ query: 'database', mode: 'pages', loaded: false })).toEqual([]);
  });
});

// docs/specs/010-palette/brand-icons.md: the strip's Search finds a Brands mark by name or alias, and before a query
// lists the marks already on the tab.
describe('searchCatalogueTiles over Brands', () => {
  it('finds a mark by name in any case and by alias, once the marks have loaded', () => {
    expect(
      from(searchCatalogueTiles({ query: 'JIRA', mode: 'pages', brands: true }), 'brand:'),
    ).toContain('brand:brand-jira');
    expect(
      from(searchCatalogueTiles({ query: 'g suite', mode: 'pages', brands: true }), 'brand:'),
    ).toContain('brand:brand-google-workspace');
    expect(from(searchCatalogueTiles({ query: 'jira', mode: 'pages' }), 'brand:')).toEqual([]);
  });

  it('lists a mark on the tab as a Brands tile, not an icon', () => {
    const tiles = searchCatalogueTiles({
      query: '',
      mode: 'pages',
      brands: true,
      tabElements: [el({ shape: 'icon', iconId: 'brand-slack' })],
    });
    expect(ids(tiles)).toEqual(['brand:brand-slack']);
  });
});

describe('searchCatalogueTiles: a Brands tile is named as a logo', () => {
  it('names Square the payments brand apart from the Square shape', () => {
    const tile = searchCatalogueTiles({ query: 'square', mode: 'pages', brands: true }).find(
      (t) => t.id === 'brand:brand-square',
    );
    expect(tile?.label).toBe('Add Square Logo');
    expect(tile?.caption).toBe('Square');
  });
});
