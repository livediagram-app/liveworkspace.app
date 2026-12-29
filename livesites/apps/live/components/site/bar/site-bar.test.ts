import { describe, expect, it } from 'vitest';
import type { Site } from '@livesites/design/site';
import {
  CONNECTED_LIBRARY_KINDS,
  LIBRARY_KINDS,
  SECTION_VARIANTS,
  blankSite,
  buildSection,
  variantsOf,
} from '@livesites/templates/site';
import {
  GLYPH_BUTTON_PX,
  SITE_BAR_ORDER,
  barKinds,
  currentPageTitle,
  placementWords,
  siteBarFold,
  type SiteBarMeasure,
} from './site-bar-model';
import { CONNECTED_GLYPH_IDS, KIND_GLYPH_NAMES, VARIANT_GLYPH_IDS } from './kind-icons';
import {
  DESCRIBE_CATEGORY,
  SAVED_CATEGORY,
  cardDrags,
  cardFooterLine,
  siteBarCategories,
  type GalleryGroups,
} from './site-bar-categories';
import { CONNECTED_GALLERY, SITE_GALLERIES, byApp, galleryOfKind } from './site-galleries';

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
    // Each glyph shown fits: the kinds, More's glyph and the switch as glyphs.
    const step = GLYPH_BUTTON_PX + m.gap;
    expect(
      m.start + glyphs.shown * step + GLYPH_BUTTON_PX + m.trailing - m.trailingGlyphSaving,
    ).toBeLessThanOrEqual(fewest - 1);
  });

  it('draws glyphs at the toolbar scale, so a scaled bar fits fewer', () => {
    const m = measure();
    const room = m.ends[2]! + m.gap + m.more + m.trailing - 1;
    const plain = siteBarFold(m, room);
    const scaled = siteBarFold({ ...m, scale: 1.15 }, room);
    expect(scaled.labels).toBe(false);
    expect(scaled.shown).toBeLessThan(plain.shown);
    const glyph = GLYPH_BUTTON_PX * 1.15;
    expect(
      m.start + scaled.shown * (glyph + m.gap) + glyph + m.trailing - m.trailingGlyphSaving,
    ).toBeLessThanOrEqual(room);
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
  // Each gallery's kinds and cards, as the bar would hand them to SectionGallery.
  const drawn = new Map<string, GalleryGroups>();
  const gallery = (id: string, _label: string, groups: GalleryGroups) => {
    drawn.set(id, groups);
    return null;
  };
  it('puts the five galleries on the bar, each kind in exactly one, its layouts its cards', () => {
    const { kinds } = siteBarCategories({
      site,
      inUse: new Set(),
      canEdit: true,
      describe: false,
      gallery,
    });
    expect(kinds.map((k) => k.label)).toEqual(['Intro', 'Content', 'Proof', 'Convert', 'Footers']);
    const every = [...SITE_GALLERIES, CONNECTED_GALLERY].flatMap((g) => g.kinds);
    expect(new Set(every).size).toBe(every.length);
    expect([...every].sort()).toEqual(
      [...LIBRARY_KINDS.map((k) => k.kind), ...CONNECTED_LIBRARY_KINDS.map((k) => k.kind)].sort(),
    );
    const proof = drawn.get('proof')!;
    expect(proof.map((g) => g.label)).toEqual(['Testimonials', 'Logos', 'Stats']);
    expect(proof[0]!.items.map((t) => t.id)).toEqual(variantsOf('testimonials').map((v) => v.id));
    expect(galleryOfKind('cta')?.id).toBe('conversion');
    expect(galleryOfKind(SAVED_CATEGORY)).toBeUndefined();
  });

  it('keeps Connected, Concepts, Saved and Describe a New One in More, Saved with its count', () => {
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
      gallery,
    });
    expect(moreOnly.map((c) => c.id)).toEqual([
      'connected',
      'concepts',
      SAVED_CATEGORY,
      DESCRIBE_CATEGORY,
    ]);
    expect(moreOnly[0]!.section).toBe('From Your Work');
    expect(moreOnly[1]!.section).toBe('Graphics');
    const saved = moreOnly.find((c) => c.id === SAVED_CATEGORY)!;
    expect(saved.count).toBe(1);
    expect(saved.section).toBe('Yours');
    expect(drawn.get(SAVED_CATEGORY)![0]!.items[0]!.badge).toBeTruthy();
  });

  it('files a saved Concept Graphic in Saved under its own kind', () => {
    const withConcept = {
      components: [
        {
          id: 'c1',
          name: 'Our Hero',
          kind: 'hero' as const,
          root: buildSection('hero.split').root,
        },
        {
          id: 'c2',
          name: 'Our Values',
          kind: 'concept' as const,
          variant: 'concept.pyramid',
          root: buildSection('concept.pyramid').root,
        },
      ],
    } as unknown as Pick<Site, 'components'>;
    siteBarCategories({
      site: withConcept,
      inUse: new Set(),
      canEdit: true,
      describe: false,
      gallery,
    });
    const groups = drawn.get(SAVED_CATEGORY)!;
    expect(groups.map((g) => g.label)).toEqual(['Hero', 'Concept Graphic']);
    expect(groups[1]!.items.map((c) => c.componentId)).toEqual(['c2']);
  });

  it('gives Concepts the palette’s Concepts groups, each graphic a Concept Graphic card', () => {
    // section-library.md "Concept graphics": the canvas palette's gallery for a site tab.
    siteBarCategories({ site, inUse: new Set(), canEdit: true, describe: false, gallery });
    const groups = drawn.get('concepts')!;
    expect(groups.map((g) => g.label)).toEqual(['Layers', 'Process', 'Relationships']);
    expect(groups.map((g) => g.items.map((c) => c.variant))).toEqual([
      ['concept.layer-stack', 'concept.pyramid', 'concept.onion'],
      ['concept.funnel', 'concept.chevrons', 'concept.timeline'],
      ['concept.cycle', 'concept.hub'],
    ]);
    // Every Concept Graphic variant is one of its cards, each a drag onto the page like any section.
    expect(groups.flatMap((g) => g.items).length).toBe(variantsOf('concept').length);
    expect(groups.every((g) => g.items.every((c) => c.kind === 'concept' && cardDrags(c)))).toBe(
      true,
    );
    expect(galleryOfKind('concept')?.id).toBe('concepts');
  });

  it('orders Connected by app, each kind under its app’s heading with its first layout’s glyph', () => {
    // section-library.md "Connected" (Thomas, 2026-12-29: "Order the connected categories by app please, and sub
    // categorise by app in the popover").
    expect(CONNECTED_GALLERY.kinds).toEqual([
      'diagram',
      'form',
      'cards',
      'articles',
      'deck',
      'infographic',
      'design',
      'docs',
    ]);
    expect(byApp(['docs', 'diagram', 'deck'])).toEqual(['diagram', 'deck', 'docs']);
    siteBarCategories({ site, inUse: new Set(), canEdit: true, describe: false, gallery });
    const groups = drawn.get('connected')!;
    expect(groups.map((g) => [g.section?.label, g.label])).toEqual([
      ['livediagram', 'Diagrams'],
      ['liveplanner', 'Forms'],
      ['liveplanner', 'Cards'],
      ['livedocuments', 'Articles'],
      ['livedocuments', 'Slides'],
      ['livedocuments', 'Infographics'],
      ['livedesign', 'Designs'],
      ['liveknowledge', 'Docs'],
    ]);
    for (const g of groups) expect(g.section?.icon).toBeTruthy();
    // The galleries on the bar are no app's.
    expect(drawn.get('proof')!.every((g) => !g.section)).toBe(true);
  });

  it('disables every card for a Participant, saying why', () => {
    siteBarCategories({ site, inUse: new Set(), canEdit: false, describe: false, gallery });
    for (const id of ['heroes', 'content', 'proof', 'conversion', 'footers'])
      expect(drawn.get(id)!.every((g) => g.items.every((t) => t.disabled?.reason))).toBe(true);
  });

  it('says where a pressed card lands, or why it cannot', () => {
    const card = {
      id: 'hero.split',
      label: 'Split',
      description: 'Words beside a picture.',
      icon: null,
      kind: 'hero' as const,
      variant: 'hero.split',
      previewKey: 'hero.split',
    };
    expect(cardFooterLine(card, () => 'after Logos')).toBe(
      'Words beside a picture. Click to add it after Logos, or drag it onto the page.',
    );
    expect(
      cardFooterLine(
        { ...card, disabled: { reason: 'Only an Editor can add sections.' } },
        () => '',
      ),
    ).toBe('Words beside a picture. Only an Editor can add sections.');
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

  it('draws a glyph of its own for every Connected layout', () => {
    const connected = SECTION_VARIANTS.filter((v) =>
      CONNECTED_LIBRARY_KINDS.some((k) => k.kind === v.kind),
    );
    expect(connected.length).toBeGreaterThanOrEqual(24);
    for (const v of connected) expect(CONNECTED_GLYPH_IDS).toContain(v.id);
  });
});
