// The faces a site may be set in (docs/specs/030-site/theme-studio.md "Fonts no longer offered", "Only what a page
// uses"): four are kept for the sites already in them and offered to no one, and a page loads its own weights alone.
import { describe, expect, it } from 'vitest';
import { BODY_FONTS, HEADING_FONTS, SITE_FONTS, googleFontsHref, siteFont } from './fonts';
import { parseTheme } from './parse';
import { THEME_PRESETS, themePreset } from './presets';
import { TYPE_PAIRINGS, shuffleTheme } from './shuffle';
import { siteFontWeights, siteFontsHref } from './site-fonts';
import type { Site, SiteNode, SiteSection } from './types';

const RETIRED = ['syne', 'unbounded', 'bebas-neue', 'space-mono'];
const NEW = [
  'red-hat-display',
  'figtree',
  'instrument-sans',
  'bitter',
  'nunito',
  'marcellus',
  'barlow-condensed',
];
const night = themePreset('night')!.theme;

describe('faces no longer offered', () => {
  it('leaves them out of every list, naming the nearest on offer', () => {
    const offered = HEADING_FONTS.map((f) => f.id);
    for (const id of RETIRED) {
      expect(offered).not.toContain(id);
      expect(siteFont(id).retired).toBe(true);
      expect(offered).toContain(siteFont(id).instead);
    }
    for (const id of NEW) expect(offered).toContain(id);
    expect([HEADING_FONTS.length, BODY_FONTS.length]).toEqual([30, 16]);
    expect(SITE_FONTS).toHaveLength(34);
  });

  it('hands none out: no preset, no pairing, no shuffle', () => {
    for (const t of [...THEME_PRESETS.map((p) => p.theme.type), ...TYPE_PAIRINGS])
      expect(RETIRED).not.toContain(t.heading);
    const syne = { ...night, type: { ...night.type, heading: 'syne' } };
    for (let i = 0; i < 80; i++)
      expect(RETIRED).not.toContain(shuffleTheme(syne, {}, i * 7919).type.heading);
    expect(night.type).toMatchObject({ heading: 'red-hat-display', headingWeight: 800 });
  });

  it('keeps a site already in one as it is, through a read and a render', () => {
    for (const id of RETIRED) {
      const theme = { ...night, type: { ...night.type, heading: id, headingWeight: 700 } };
      expect(parseTheme(theme, night).type.heading).toBe(id);
      expect(googleFontsHref([id])).toContain(siteFont(id).family.replace(' ', '+'));
    }
    // A face nobody knows still falls back to the theme's own.
    expect(parseTheme({ type: { heading: 'gone' } }, night).type.heading).toBe('red-hat-display');
  });
});

const text: SiteNode = { id: 't', type: 'text', props: { text: 'Hello', textStyle: 'h1' } };
const site = (over: Partial<SiteSection> = {}, child: SiteNode = text, theme = night) =>
  ({
    theme,
    sections: [
      {
        id: 's',
        pageId: 'p',
        kind: 'text',
        root: { id: 'r', type: 'section', props: {}, children: [child] },
        ...over,
      },
    ],
  }) as Pick<Site, 'theme' | 'sections'>;

describe('only what a page uses', () => {
  it('loads the heading weight and the body weights, snapped to each face', () => {
    expect(siteFontWeights(site())).toEqual({ 'red-hat-display': [800], manrope: [400, 500, 600] });
    expect(siteFontsHref(site())).toBe(
      'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600&family=Red+Hat+Display:wght@800&display=swap',
    );
  });

  it('adds bold where connected content, a video or a logo mark draws it', () => {
    const logo: SiteNode = { id: 'l', type: 'image', props: { logo: true, mark: 'orbit' } };
    expect(siteFontWeights(site({ kind: 'articles' })).manrope).toContain(700);
    expect(
      siteFontWeights(site({}, { id: 'v', type: 'image', props: { media: 'video' } })).manrope,
    ).toContain(700);
    expect(siteFontWeights(site({}, logo))['red-hat-display']).toEqual([800, 700, 800]);
    expect(siteFontsHref(site({}, logo))).toContain('Red+Hat+Display:wght@700;800');
  });

  it('loads one face for a theme set in one, and no weight list for a regular alone', () => {
    const type = { ...night.type, heading: 'inter', body: 'inter', headingWeight: 700 };
    const one = site({}, text, { ...night, type });
    expect(siteFontsHref(one)).toContain('css2?family=Inter:wght@400;500;600;700&display');
    expect(googleFontsHref(['anton', 'gone'])).toContain('family=Anton&');
    expect(googleFontsHref([])).toBe('');
  });
});
