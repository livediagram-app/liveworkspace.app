import { describe, expect, it } from 'vitest';
import { THEME_PRESETS, type Site } from '@livesite/design/site';
import {
  CONNECTED_LIBRARY_KINDS,
  LIBRARY_KINDS,
  SECTION_VARIANTS,
  blankSite,
  buildSection,
  variantsOf,
} from '@livesite/templates/site';
import {
  GLYPH_BUTTON_PX,
  SITE_BAR_ORDER,
  barKinds,
  currentPageTitle,
  placementWords,
  siteBarFold,
  type SiteBarMeasure,
} from './site-bar-model';
import { KIND_GLYPH_NAMES, VARIANT_GLYPH_IDS } from './kind-icons';
import {
  DESCRIBE_CATEGORY,
  SAVED_CATEGORY,
  cardDrags,
  siteBarCategories,
} from './site-bar-categories';
import {
  colourWord,
  motionSummary,
  paletteSummary,
  shapeSummary,
  typeSummary,
} from './theme-summary';

// Fifteen kinds, each named button 90 px with an 8 px gap from x = 10.
const measure = (over: Partial<SiteBarMeasure> = {}): SiteBarMeasure => ({
  ends: SITE_BAR_ORDER.map((_, i) => 10 + 90 * (i + 1) + 8 * i),
  start: 10,
  gap: 8,
  more: 140,
  trailing: 220,
  trailingGlyphSaving: 100,
  ...over,
});

describe('SITE_BAR_ORDER', () => {
  it('holds every page kind once, most used first', () => {
    expect(new Set(SITE_BAR_ORDER).size).toBe(SITE_BAR_ORDER.length);
    expect([...SITE_BAR_ORDER].sort()).toEqual(LIBRARY_KINDS.map((k) => k.kind).sort());
    expect(SITE_BAR_ORDER.slice(0, 7)).toEqual([
      'hero',
      'features',
      'pricing',
      'testimonials',
      'cta',
      'contact',
      'faq',
    ]);
    expect(
      barKinds()
        .map((k) => k.short)
        .slice(0, 5),
    ).toEqual(['Hero', 'Features', 'Pricing', 'Quotes', 'Action']);
  });
});

describe('siteBarFold', () => {
  it('shows every kind named when they all fit', () => {
    const m = measure();
    const room = m.ends.at(-1)! + m.gap + m.more + m.trailing;
    expect(siteBarFold(m, room)).toEqual({ labels: true, shown: 15 });
  });

  it('folds from the end, one kind at a time, as the room shrinks', () => {
    const m = measure();
    // Room for the first eight named, with More and the trailing pair.
    const room = m.ends[7]! + m.gap + m.more + m.trailing;
    expect(siteBarFold(m, room)).toEqual({ labels: true, shown: 8 });
    expect(siteBarFold(m, room - 1)).toEqual({ labels: true, shown: 7 });
  });

  it('keeps names down to three kinds, then shows glyphs, which fit more', () => {
    const m = measure();
    const fewest = m.ends[2]! + m.gap + m.more + m.trailing;
    expect(siteBarFold(m, fewest)).toEqual({ labels: true, shown: 3 });
    const glyphs = siteBarFold(m, fewest - 1);
    expect(glyphs.labels).toBe(false);
    expect(glyphs.shown).toBeGreaterThan(3);
    // Each glyph shown fits: the kinds, More's glyph and the trailing pair as glyphs.
    const step = GLYPH_BUTTON_PX + m.gap;
    expect(
      m.start + glyphs.shown * step + GLYPH_BUTTON_PX + m.trailing - m.trailingGlyphSaving,
    ).toBeLessThanOrEqual(fewest - 1);
  });

  it('shows no kinds, only More, in no room at all', () => {
    expect(siteBarFold(measure(), 0)).toEqual({ labels: false, shown: 0 });
  });
});

function siteWith(): { site: Site; home: string; about: string; ids: string[] } {
  const base = blankSite('Bakery');
  const home = base.pages[0]!.id;
  const about = 'p-about';
  const a = { ...buildSection('hero.split'), pageId: home };
  const b = { ...buildSection(variantsOf('features')[0]!.id), pageId: home };
  const site: Site = {
    ...base,
    pages: [...base.pages, { id: about, route: '/about', title: 'About' }],
    sections: [...base.sections, a, b],
  };
  return { site, home, about, ids: [a.id, b.id] };
}

describe('placementWords', () => {
  const none = { insertAt: null, selection: null, pageId: null };
  it("says a header or footer replaces the site's own", () => {
    const { site } = siteWith();
    expect(placementWords(site, 'header', none)).toBe("as the site's header");
    expect(placementWords(site, 'footer', none)).toBe("as the site's footer");
  });

  it('lands at the end of the page, after its last section, with nothing selected', () => {
    const { site } = siteWith();
    expect(placementWords(site, 'pricing', none)).toBe('after Features');
  });

  it('lands after the selected section', () => {
    const { site, ids } = siteWith();
    expect(placementWords(site, 'pricing', { ...none, selection: { sectionId: ids[0]! } })).toBe(
      'after Hero',
    );
  });

  it("lands where the Add Section line aims, else at an empty page's end", () => {
    const { site, home, about } = siteWith();
    expect(placementWords(site, 'pricing', { ...none, insertAt: { pageId: home, index: 0 } })).toBe(
      'before Hero',
    );
    expect(placementWords(site, 'pricing', { ...none, pageId: about })).toBe('at the end of About');
  });
});

describe('currentPageTitle', () => {
  it("names the store's page, else the first", () => {
    const { site, about } = siteWith();
    expect(currentPageTitle(site, about)).toBe('About');
    expect(currentPageTitle(site, 'gone')).toBe(site.pages[0]!.title);
    expect(currentPageTitle({ pages: [] }, null)).toBe('Untitled Page');
  });
});

describe('siteBarCategories', () => {
  const site = { components: [] };
  it('gives each kind its short name on the button and its full name to a screen reader', () => {
    const { kinds } = siteBarCategories({ site, inUse: new Set(), canEdit: true, describe: false });
    expect(kinds.map((k) => k.id)).toEqual([...SITE_BAR_ORDER]);
    const quotes = kinds.find((k) => k.id === 'testimonials')!;
    expect(quotes.label).toBe('Quotes');
    expect(quotes.ariaLabel).toBe('Testimonials');
    expect(quotes.tiles!.map((t) => t.id)).toEqual(variantsOf('testimonials').map((v) => v.id));
  });

  it('keeps Connected, Saved and Describe a New One in More, Saved with its count', () => {
    const withSaved = {
      components: [
        {
          id: 'c1',
          name: 'Our Hero',
          kind: 'hero' as const,
          root: buildSection('hero.split').root,
        },
      ],
    } as unknown as Pick<Site, 'components'>;
    const { moreOnly } = siteBarCategories({
      site: withSaved,
      inUse: new Set(['c1']),
      canEdit: true,
      describe: true,
    });
    expect(moreOnly.map((c) => c.id)).toEqual([
      ...CONNECTED_LIBRARY_KINDS.map((k) => k.kind),
      SAVED_CATEGORY,
      DESCRIBE_CATEGORY,
    ]);
    expect(moreOnly[0]!.section).toBe('Connected');
    const saved = moreOnly.find((c) => c.id === SAVED_CATEGORY)!;
    expect(saved.count).toBe(1);
    expect(saved.section).toBe('Yours');
    expect(saved.tiles![0]!.badge).toBeTruthy();
  });

  it('disables every card for a Participant, saying why', () => {
    const { kinds } = siteBarCategories({
      site,
      inUse: new Set(),
      canEdit: false,
      describe: false,
    });
    expect(kinds.every((k) => k.tiles!.every((t) => t.disabled?.reason))).toBe(true);
  });

  it("drags a page kind's card, never a header's or footer's", () => {
    expect(cardDrags({ variant: 'hero.split', kind: 'hero' })).toBe(true);
    expect(cardDrags({ variant: 'header.bar', kind: 'header' })).toBe(false);
    expect(cardDrags({ variant: 'footer.big', kind: 'footer' })).toBe(false);
    expect(cardDrags({ kind: 'hero' })).toBe(false);
    expect(cardDrags({ variant: 'hero.split', kind: 'hero', disabled: { reason: 'x' } })).toBe(
      false,
    );
  });
});

describe('kind-icons', () => {
  it('draws a glyph for every kind and every page variant', () => {
    for (const k of LIBRARY_KINDS) expect(KIND_GLYPH_NAMES).toContain(k.icon);
    const pageVariants = SECTION_VARIANTS.filter(
      (v) => !CONNECTED_LIBRARY_KINDS.some((k) => k.kind === v.kind),
    );
    for (const v of pageVariants) expect(VARIANT_GLYPH_IDS).toContain(v.id);
  });
});

describe('theme-summary', () => {
  it('puts every preset in words', () => {
    for (const p of THEME_PRESETS) {
      expect(typeSummary(p.theme)).toMatch(/^[A-Z].+, [A-Z]/);
      expect(paletteSummary(p.theme)).toMatch(/ on (Light|Dark)$/);
      expect(shapeSummary(p.theme)).toMatch(/ Corners$/);
      expect(motionSummary(p.theme)).toMatch(/^[A-Z]/);
    }
  });

  it('names a colour by its hue, or as Grey, Black or White', () => {
    expect(colourWord('#4f46e5')).toBe('Indigo');
    expect(colourWord('#dc2626')).toBe('Red');
    expect(colourWord('#16a34a')).toBe('Green');
    expect(colourWord('#000000')).toBe('Black');
    expect(colourWord('#ffffff')).toBe('White');
    expect(colourWord('#808080')).toBe('Grey');
  });
});
