// The Toolbar strip's Search over Icons, Stickers and Technology
// (docs/specs/007-editor/toolbar-layout.md "Search: every element type").
import { beforeAll, describe, expect, it } from 'vitest';
import type { Element } from '@livedocuments/document';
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
  it('finds icons, stickers and technology marks where the palette offers them', () => {
    const pages = searchCatalogueTiles({ query: 'database' });
    expect(from(pages, 'icon:').length).toBeGreaterThan(0);
    expect(from(pages, 'tech:').length).toBeGreaterThan(0);
    expect(from(searchCatalogueTiles({ query: 'lambda', pagesKind: 'slide' }), 'tech:')).toContain(
      'tech:aws-lambda',
    );
    // A card's palette offers no catalogue.
    expect(searchCatalogueTiles({ query: 'database', pagesKind: 'flashcard' })).toEqual([]);
    const sticker = getStickerCatalog()[0]!;
    expect(ids(searchCatalogueTiles({ query: sticker.label }))).toContain(`sticker:${sticker.id}`);
  });

  it('caps each catalogue, best match first', () => {
    const found = searchCatalogueTiles({ query: 'e' });
    for (const prefix of ['icon:', 'sticker:', 'tech:']) {
      expect(from(found, prefix).length).toBeLessThanOrEqual(CATALOGUE_MATCH_LIMIT);
    }
    const first = getLineArtIconCatalog()[0]!;
    // An exact name ranks first.
    expect(ids(searchCatalogueTiles({ query: first.label }))[0]).toBe(`icon:${first.id}`);
  });

  it('lists the entries on the tab before anything is typed', () => {
    const icon = getLineArtIconCatalog()[0]!;
    const sticker = getStickerCatalog()[0]!;
    const onTab = searchCatalogueTiles({
      query: '',
      tabElements: [
        el({ shape: 'icon', iconId: icon.id }),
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
    expect(searchCatalogueTiles({ query: ' ' })).toEqual([]);
  });

  it('searches every catalogue well inside a keystroke budget', () => {
    const start = cpuNowMs();
    for (let i = 0; i < 20; i++) searchCatalogueTiles({ query: 'e' });
    // A query matching most of every catalogue; a keystroke runs one.
    expect((cpuNowMs() - start) / 20).toBeLessThan(cpuBudgetMs(16));
  });

  it('lists nothing until the catalogues have loaded', () => {
    expect(searchCatalogueTiles({ query: 'database', loaded: false })).toEqual([]);
  });
});

describe('searchCatalogueTiles: Brands (docs/specs/010-palette/brand-icons.md)', () => {
  it('lists no brand until the Brands marks have loaded, then finds one by name or alias', () => {
    expect(from(searchCatalogueTiles({ query: 'jira' }), 'brand:')).toEqual([]);
    expect(from(searchCatalogueTiles({ query: 'jira', brands: true }), 'brand:')).toContain(
      'brand:brand-jira',
    );
    expect(from(searchCatalogueTiles({ query: 'g suite', brands: true }), 'brand:')).toContain(
      'brand:brand-google-workspace',
    );
    expect(searchCatalogueTiles({ query: 'jira', brands: true, pagesKind: 'flashcard' })).toEqual(
      [],
    );
  });

  it('lists the brand marks already on the tab apart from the technology marks', () => {
    const tab = [
      el({ shape: 'icon', iconId: 'brand-slack' }),
      el({ id: 'y', shape: 'icon', iconId: 'aws-s3' }),
    ];
    const listed = ids(searchCatalogueTiles({ query: '', tabElements: tab, brands: true }));
    expect(listed).toContain('brand:brand-slack');
    expect(listed).toContain('tech:aws-s3');
    expect(listed).not.toContain('tech:brand-slack');
  });
});

describe('searchCatalogueTiles: a Brands tile is named as a logo', () => {
  it('names Square the payments brand apart from the Square shape', () => {
    const tile = searchCatalogueTiles({ query: 'square', brands: true }).find(
      (t) => t.id === 'brand:brand-square',
    );
    expect(tile?.label).toBe('Add Square Logo');
    expect(tile?.caption).toBe('Square');
  });
});
