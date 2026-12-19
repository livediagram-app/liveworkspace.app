import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { svgPathBbox } from 'svg-path-bbox';
import { describe, expect, it } from 'vitest';

import manifest from '../simple-icons-manifest.json';
import {
  BRAND_ICON_CATALOG,
  DARK_INK,
  inkOn,
  luminance,
  tileRing,
  WHITE_INK,
} from './brand-icon-catalog';
import {
  BRAND_GROUP_LABEL_MAX,
  BRAND_GROUPS,
  BRAND_ICON_IDS,
  brandGroupWords,
  isBrandIconId,
  TECH_SUPERSEDED_BY_BRAND,
} from './brand-icon-ids';
import { centreOffsetPx } from './centring';
import { techGlyphStrokeUnits, techIconArtMarkup } from './markup';
import { resolveIconExportArt } from './resolve';
import { SIMPLE_ICON_MARKS, SIMPLE_ICONS_VERSION } from './simple-icons.generated';
import {
  simpleIconPath,
  simpleIconsModule,
  SIMPLE_ICONS_FILE,
  type SimpleIconData,
} from './simple-icons-vendor';
import { TECH_ICON_CATALOG } from './tech-icon-catalog';
import { isTechIconId, TECH_ICON_IDS } from './tech-icon-ids';

// docs/specs/010-palette/brand-icons.md.
const require = createRequire(import.meta.url);
const byId = new Map(BRAND_ICON_CATALOG.map((b) => [b.id, b]));

describe('the Brands catalogue', () => {
  it('holds at least 60 marks, each with a name, a brand colour and a group', () => {
    expect(BRAND_ICON_CATALOG.length).toBeGreaterThanOrEqual(60);
    const groups = new Set(BRAND_GROUPS.map((g) => g.id));
    for (const b of BRAND_ICON_CATALOG) {
      expect(b.label.length, b.id).toBeGreaterThan(0);
      expect(b.color, b.id).toMatch(/^#[0-9A-F]{6}$/);
      expect(groups.has(b.group), b.id).toBe(true);
    }
  });

  it('names every group in one short word that fits one line of a tile (Work Tracker 1979)', () => {
    expect(BRAND_GROUPS.map((g) => g.label)).toEqual([
      'Work',
      'Docs',
      'Chat',
      'Code',
      'Design',
      'CRM',
      'Storage',
      'Payments',
      'Automation',
      'Monitoring',
    ]);
    for (const g of BRAND_GROUPS) {
      expect(g.label, g.id).not.toMatch(/\s/);
      expect(g.label.length, g.id).toBeLessThanOrEqual(BRAND_GROUP_LABEL_MAX);
      // A group is still searched by its name, whatever else it is searched by.
      expect(brandGroupWords(g.id).split(' '), g.id).toContain(g.label.toLowerCase());
    }
    expect(brandGroupWords('docs')).toContain('knowledge');
    expect(brandGroupWords('commerce')).toContain('commerce');
  });

  it('fills every group', () => {
    const used = new Set(BRAND_ICON_CATALOG.map((b) => b.group));
    expect(BRAND_GROUPS.filter((g) => !used.has(g.id)).map((g) => g.id)).toEqual([]);
  });

  it('includes the tools the card names', () => {
    const labels = new Set(BRAND_ICON_CATALOG.map((b) => b.short ?? b.label));
    for (const name of [
      'Atlassian',
      'Jira',
      'Confluence',
      'Trello',
      'Bitbucket',
      'Notion',
      'Slack',
      'Teams',
      'Zoom',
      'Workspace',
      'M365',
      'GitHub',
      'GitLab',
      'Figma',
      'Miro',
      'Asana',
      'Linear',
      'Salesforce',
      'HubSpot',
    ]) {
      expect(labels.has(name), name).toBe(true);
    }
  });

  it('matches the first-load id set exactly, and every id is a brand- id', () => {
    expect(new Set(BRAND_ICON_CATALOG.map((b) => b.id))).toEqual(BRAND_ICON_IDS);
    expect(BRAND_ICON_CATALOG.length).toBe(BRAND_ICON_IDS.size);
    for (const id of BRAND_ICON_IDS) expect(id.startsWith('brand-')).toBe(true);
  });

  it('shares no id with the Technology catalogue, and draws as a coloured mark', () => {
    for (const id of BRAND_ICON_IDS) expect(TECH_ICON_IDS.has(id)).toBe(false);
    expect(isBrandIconId('brand-jira')).toBe(true);
    expect(isBrandIconId('aws-s3')).toBe(false);
    expect(isBrandIconId(undefined)).toBe(false);
    expect(isTechIconId('brand-jira')).toBe(true);
    expect(isTechIconId('aws-s3')).toBe(true);
  });

  it('names only Technology marks that exist, each standing for a Brands mark', () => {
    for (const [tech, brand] of Object.entries(TECH_SUPERSEDED_BY_BRAND)) {
      expect(TECH_ICON_IDS.has(tech), tech).toBe(true);
      expect(BRAND_ICON_IDS.has(brand), brand).toBe(true);
    }
  });

  it('keeps every brand colour: the tile is the colour, never recoloured', () => {
    const jira = byId.get('brand-jira')!;
    expect(jira.color).toBe(`#${SIMPLE_ICON_MARKS.jira!.hex}`);
    const art = resolveIconExportArt('brand-jira');
    expect(art?.colored).toBe(true);
    expect(art?.markup).toContain(`fill="${jira.color}"`);
    expect(art?.markup).toBe(techIconArtMarkup(jira));
  });

  it('draws a Simple Icons mark as its own path, a stand-in as our line art', () => {
    const jira = byId.get('brand-jira')!;
    expect(jira.source).toBe('simple-icons');
    expect(jira.glyph).toContain(SIMPLE_ICON_MARKS.jira!.path);
    const slack = byId.get('brand-slack')!;
    expect(slack.source).toBe('drawn');
    expect(slack.glyph).not.toMatch(/<path[^>]*fill=/);
  });

  it('uses every vendored mark, and vendors every mark it uses', () => {
    const used = new Set(
      BRAND_ICON_CATALOG.filter((b) => b.source === 'simple-icons').map(
        (b) => Object.entries(SIMPLE_ICON_MARKS).find(([, m]) => b.glyph.includes(m.path))![0],
      ),
    );
    expect([...used].sort()).toEqual([...manifest.slugs].sort());
  });
});

describe('legibility on any canvas', () => {
  it('inks a mark white on a dark or mid colour and near-black on a light one, at 3:1 or more', () => {
    const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    for (const b of BRAND_ICON_CATALOG) {
      const ink = inkOn(b.color);
      expect(contrast(luminance(b.color), luminance(ink)), b.id).toBeGreaterThanOrEqual(3);
    }
    expect(inkOn('#FFE01B')).toBe(DARK_INK);
    expect(inkOn('#0052CC')).toBe(WHITE_INK);
  });

  it('rings a near-black tile in light and a near-white one in dark, and leaves the rest', () => {
    expect(tileRing('#000000')).toContain('stroke="#fff"');
    expect(tileRing('#FFFFFF')).toContain('stroke="#000"');
    expect(tileRing('#0052CC')).toBe('');
    expect(byId.get('brand-notion')!.glyph).toContain('stroke="#fff"');
    expect(byId.get('brand-github')!.glyph).toContain('stroke="#fff"');
  });

  it('reads luminance from a colour with or without its hash', () => {
    expect(luminance('#FFFFFF')).toBeCloseTo(1);
    expect(luminance('000000')).toBe(0);
  });
});

describe('placement on the tile', () => {
  it('centres every Simple Icons mark within half a unit of the tile centre', () => {
    const off: string[] = [];
    for (const [slug, m] of Object.entries(SIMPLE_ICON_MARKS)) {
      const [x0, y0, x1, y1] = svgPathBbox(m.path);
      const dx = (x0 + x1) / 2 - 12;
      const dy = (y0 + y1) / 2 - 12;
      // Scaled onto the tile (13 of 24 units), half a unit of the mark is about a quarter of a tile unit.
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)
        off.push(`${slug} ${dx.toFixed(2)} ${dy.toFixed(2)}`);
    }
    expect(off).toEqual([]);
  });

  it('centres every drawn stand-in on the tile, as a Technology glyph is', () => {
    const px = 32;
    const off = BRAND_ICON_CATALOG.filter((b) => b.source === 'drawn')
      .map((b) => ({
        id: b.id,
        o: centreOffsetPx(b.glyph, {
          units: 24,
          sizePx: px,
          strokeUnits: techGlyphStrokeUnits(px),
        }),
      }))
      .filter(({ o }) => !o || Math.abs(o.dx) > 0.5 || Math.abs(o.dy) > 0.5)
      .map(({ id, o }) => `${id} ${JSON.stringify(o)}`);
    expect(off).toEqual([]);
  });

  it('gives no two stand-ins the same glyph, nor one a Technology glyph', () => {
    const glyphs = BRAND_ICON_CATALOG.filter((b) => b.source === 'drawn').map((b) => b.glyph);
    expect(new Set(glyphs).size).toBe(glyphs.length);
    const tech = new Set(TECH_ICON_CATALOG.map((t) => t.glyph));
    expect(glyphs.filter((g) => tech.has(g))).toEqual([]);
  });
});

describe('vendoring Simple Icons', () => {
  const data = JSON.parse(
    readFileSync(require.resolve('simple-icons/icons.json'), 'utf8'),
  ) as SimpleIconData[];
  const readSvg = (slug: string) =>
    readFileSync(require.resolve(`simple-icons/icons/${slug}.svg`), 'utf8');

  it('keeps the generated module current with the pinned package and the manifest', () => {
    const current = readFileSync(new URL(`./${SIMPLE_ICONS_FILE}`, import.meta.url), 'utf8');
    expect(simpleIconsModule(manifest, data, readSvg)).toBe(current);
    expect(SIMPLE_ICONS_VERSION).toBe(manifest.version);
  });

  it('refuses a mark the package lacks, one with its own licence, or a bad colour', () => {
    const one = (slugs: string[], d: unknown[]) =>
      simpleIconsModule(
        { version: '1', slugs },
        d as never,
        () => '<svg viewBox="0 0 24 24"><path d="M0 0h1"/></svg>',
      );
    expect(() => one(['nope'], [])).toThrow(/unknown mark nope/);
    expect(() =>
      one(['x'], [{ slug: 'x', title: 'X', hex: '000000', license: { type: 'MIT' } }]),
    ).toThrow(/own licence/);
    expect(() => one(['x'], [{ slug: 'x', title: 'X', hex: 'zz' }])).toThrow(/hex/);
    expect(one(['x'], [{ slug: 'x', title: 'X', hex: '0A0B0C' }])).toContain(`"x": { title: "X"`);
  });

  it('reads the one path of a mark, and refuses anything else', () => {
    expect(simpleIconPath('<svg viewBox="0 0 24 24"><path d="M1 2"/></svg>', 's')).toBe('M1 2');
    expect(() => simpleIconPath('<svg viewBox="0 0 24 24"></svg>', 's')).toThrow(/one path/);
    expect(() => simpleIconPath('<svg viewBox="0 0 32 32"><path d="M1 2"/></svg>', 's')).toThrow(
      /24 box/,
    );
  });
});
