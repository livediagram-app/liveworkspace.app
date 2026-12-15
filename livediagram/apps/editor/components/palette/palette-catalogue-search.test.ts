// The Toolbar strip's Search over Icons, Stickers and Technology
// (docs/specs/007-editor/toolbar-layout.md "Search: every element type").
import { beforeAll, describe, expect, it } from 'vitest';
import type { Element } from '@livediagram/document';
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
  it("finds icons and technology marks in Diagram's own section", () => {
    const { here, elsewhere } = searchCatalogueTiles({ query: 'database', mode: 'diagram' });
    expect(from(here, 'icon:').length).toBeGreaterThan(0);
    expect(from(here, 'tech:').length).toBeGreaterThan(0);
    // Stickers are Workshop's (docs/specs/012-collaboration/workshop-mode.md), so only they sit elsewhere.
    expect(elsewhere.filter((t) => !t.id.startsWith('sticker:'))).toEqual([]);
  });

  it('finds technology marks by the category names, Tech, Technology and Tech Icons', () => {
    for (const query of ['tech', 'technology', 'tech icons']) {
      const { here } = searchCatalogueTiles({ query, mode: 'diagram' });
      expect(from(here, 'tech:').length).toBeGreaterThan(0);
    }
  });

  it("still finds stickers from Diagram, in the other modes' section", () => {
    const sticker = getStickerCatalog()[0]!;
    const diagram = searchCatalogueTiles({ query: sticker.label, mode: 'diagram' });
    expect(from(diagram.here, 'sticker:')).toEqual([]);
    expect(ids(diagram.elsewhere)).toContain(`sticker:${sticker.id}`);
    const workshop = searchCatalogueTiles({ query: sticker.label, mode: 'workshop' });
    expect(ids(workshop.here)).toContain(`sticker:${sticker.id}`);
  });

  it("puts a catalogue the mode does not offer in the other modes' section", () => {
    // Workshop offers Icons and Stickers but not Technology.
    const workshop = searchCatalogueTiles({ query: 'database', mode: 'workshop' });
    expect(from(workshop.here, 'tech:')).toEqual([]);
    expect(from(workshop.elsewhere, 'tech:').length).toBeGreaterThan(0);
  });

  it('caps each catalogue, best match first', () => {
    const { here } = searchCatalogueTiles({ query: 'e', mode: 'diagram' });
    for (const prefix of ['icon:', 'tech:', 'sticker:']) {
      expect(from(here, prefix).length).toBeLessThanOrEqual(CATALOGUE_MATCH_LIMIT);
    }
    const first = getLineArtIconCatalog()[0]!;
    // An exact name ranks first.
    expect(ids(searchCatalogueTiles({ query: first.label, mode: 'diagram' }).here)[0]).toBe(
      `icon:${first.id}`,
    );
  });

  it('lists the entries on the tab before anything is typed', () => {
    const icon = getLineArtIconCatalog()[0]!;
    const sticker = getStickerCatalog()[0]!;
    const { here, elsewhere } = searchCatalogueTiles({
      query: '',
      mode: 'diagram',
      tabElements: [
        el({ shape: 'icon', iconId: icon.id }),
        el({ shape: 'icon', iconId: 'aws-s3' }),
        el({ shape: 'sticker', stickerId: sticker.id }),
        el({ shape: 'square' }),
      ],
    });
    expect(ids(here).sort()).toEqual([`icon:${icon.id}`, 'tech:aws-s3'].sort());
    expect(ids(elsewhere)).toEqual([`sticker:${sticker.id}`]);
  });

  it('lists nothing before typing on a tab with no catalogue entries', () => {
    expect(searchCatalogueTiles({ query: ' ', mode: 'diagram' })).toEqual({
      here: [],
      elsewhere: [],
    });
  });

  it('searches every catalogue well inside a keystroke budget', () => {
    const start = cpuNowMs();
    for (let i = 0; i < 20; i++) searchCatalogueTiles({ query: 'e', mode: 'diagram' });
    // A query matching most of every catalogue; a keystroke runs one.
    expect((cpuNowMs() - start) / 20).toBeLessThan(cpuBudgetMs(16));
  });

  it('lists nothing until the catalogues have loaded', () => {
    expect(searchCatalogueTiles({ query: 'database', mode: 'diagram', loaded: false })).toEqual({
      here: [],
      elsewhere: [],
    });
  });
});

describe('searchCatalogueTiles: Brands (docs/specs/010-palette/brand-icons.md)', () => {
  it("lists no brand until the marks have loaded, then finds one by name or alias in Diagram's own section", () => {
    expect(from(searchCatalogueTiles({ query: 'jira', mode: 'diagram' }).here, 'brand:')).toEqual(
      [],
    );
    const { here } = searchCatalogueTiles({ query: 'JIRA', mode: 'diagram', brands: true });
    expect(from(here, 'brand:')).toContain('brand:brand-jira');
    expect(
      from(
        searchCatalogueTiles({ query: 'g suite', mode: 'workshop', brands: true }).here,
        'brand:',
      ),
    ).toContain('brand:brand-google-workspace');
  });

  it('offers one GitHub: the Brands mark, not the Technology one', () => {
    const { here } = searchCatalogueTiles({ query: 'github', mode: 'diagram', brands: true });
    expect(ids(here)).toContain('brand:brand-github');
    expect(ids(here)).not.toContain('tech:github');
  });

  it('lists the brand marks already on the tab apart from the technology marks', () => {
    const tab = [
      el({ shape: 'icon', iconId: 'brand-slack' }),
      el({ id: 'y', shape: 'icon', iconId: 'aws-s3' }),
    ];
    const { here } = searchCatalogueTiles({
      query: '',
      mode: 'diagram',
      tabElements: tab,
      brands: true,
    });
    expect(ids(here)).toContain('brand:brand-slack');
    expect(ids(here)).toContain('tech:aws-s3');
    expect(ids(here)).not.toContain('tech:brand-slack');
  });
});

describe('searchCatalogueTiles: a Brands tile is named as a logo', () => {
  it('names Square the payments brand apart from the Square shape', () => {
    const tile = searchCatalogueTiles({ query: 'square', mode: 'diagram', brands: true }).here.find(
      (t) => t.id === 'brand:brand-square',
    );
    expect(tile?.label).toBe('Add Square Logo');
    expect(tile?.caption).toBe('Square');
  });
});
