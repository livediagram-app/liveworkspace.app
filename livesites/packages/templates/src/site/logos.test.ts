// Logos as pictures (docs/specs/030-site/section-library.md "A logo may be a picture"): every Logos layout draws its
// logos' pictures or marks, named by their words, in classes only (the published page allows no style attribute); a
// logo with no picture shows its words; a new logo takes the next unused mark; Colours and Logo Height ride through
// Swap Layout; a marquee repeats itself only on a published page; the reader keeps only valid logo props.
import { describe, expect, it } from 'vitest';
import {
  LOGO_MARK_IDS,
  baseCss,
  nextLogoMark,
  parseProps,
  renderSectionHtml,
  renderSitePage,
  sectionRoot,
  setNodeProps,
  type Site,
  type SiteNode,
  type SiteSection,
} from '@livesites/design/site';
import { buildSection, swapLayout, variantsOf } from './section-library';
import { addSectionItem, groupItems, removeSectionItem } from './section-items';
import { extractContent } from './section-content';

function siteOf(section: Omit<SiteSection, 'pageId'>): Site {
  return {
    v: 1,
    settings: { name: 'Fieldwork' },
    theme: {
      type: {
        heading: 'inter',
        body: 'inter',
        headingWeight: 700,
        headingTracking: 0,
        scale: 1.25,
        baseSize: 17,
      },
      palette: {
        background: '#ffffff',
        surface: '#f4f4f5',
        text: '#111111',
        muted: '#555555',
        accent: '#0e7490',
        'accent-ink': '#ffffff',
      },
      shape: 'soft',
      motion: 'calm',
    },
    pages: [{ id: 'p1', route: '/', title: 'Home' }],
    sections: [{ ...section, pageId: 'p1' }],
  };
}

const logosOf = (root: SiteNode) =>
  groupItems(root).map((item) => (item.children ?? []).find((c) => c.type === 'image')!);

describe('every Logos layout', () => {
  const variants = variantsOf('logos');

  it('has at least eight layouts, Ruled Wall and Marquee among them', () => {
    expect(variants.length).toBeGreaterThanOrEqual(8);
    expect(variants.map((v) => v.id)).toEqual(
      expect.arrayContaining(['logos.tiles', 'logos.marquee']),
    );
  });

  it.each(variants.map((v) => v.id))(
    '%s draws every sample logo as a mark named by its words, no style attribute',
    (id) => {
      const built = buildSection(id);
      const site = siteOf(built);
      const html = renderSectionHtml(site, site.sections[0]!);
      expect(html).not.toMatch(/\sstyle=/);
      for (const name of ['Northfold', 'Halden', 'Millrace', 'Oakbank', 'Calder', 'Kestrel'])
        expect(html).toContain(`role="img" aria-label="${name}"`);
      // The words a picture stands in for are not drawn twice.
      expect(html.match(/class="ls-text[^"]*"[^>]*>Northfold</g) ?? []).toHaveLength(0);
    },
  );

  it.each(variants.map((v) => v.id))('%s shows a logo with no picture as its words', (id) => {
    const built = buildSection(id, { items: [{ title: 'Calder Trust' }] });
    const site = siteOf(built);
    const html = renderSectionHtml(site, site.sections[0]!);
    expect(html).toContain('Calder Trust');
    expect(html).not.toContain('ls-lgo');
  });
});

describe('a logo picture', () => {
  it('is the person’s own picture with the name as its alt text', () => {
    const built = buildSection('logos.row', {
      items: [{ title: 'Northfold', image: { src: 'https://example.com/northfold.png' } }],
    });
    const site = siteOf(built);
    const html = renderSectionHtml(site, site.sections[0]!);
    expect(html).toContain('<img src="https://example.com/northfold.png" alt="Northfold"');
    expect(html).not.toMatch(/\sstyle=/);
  });
});

describe('logo items', () => {
  it('a new logo takes the first mark none of the others shows', () => {
    const site = siteOf(buildSection('logos.tiles'));
    const s = site.sections[0]!;
    const { site: next, id } = addSectionItem(site, s.id);
    expect(id).toBeTruthy();
    const root = sectionRoot(next, next.sections[0]!);
    const marks = logosOf(root).map((n) => n.props.mark);
    expect(marks).toHaveLength(7);
    expect(marks[6]).toBe('spark');
    expect(new Set(marks).size).toBe(7);
    // And it goes again.
    const removed = removeSectionItem(next, s.id, id!);
    expect(groupItems(sectionRoot(removed, removed.sections[0]!))).toHaveLength(6);
  });

  it('a section of names gets a name, never a mark among words', () => {
    const site = siteOf(buildSection('logos.badges', { items: [{ title: 'A' }, { title: 'B' }] }));
    const { site: next } = addSectionItem(site, site.sections[0]!.id);
    const logos = logosOf(sectionRoot(next, next.sections[0]!));
    expect(logos.every((n) => !n.props.mark && n.props.logo)).toBe(true);
  });

  it('runs through every mark before repeating one', () => {
    expect(nextLogoMark([...LOGO_MARK_IDS])).toBe(LOGO_MARK_IDS[0]);
    expect(nextLogoMark(['orbit'])).toBe('summit');
  });
});

describe('Colours and Logo Height', () => {
  it('are read back as content and kept by Swap Layout', () => {
    const built = buildSection('logos.row');
    let site = siteOf(built);
    site = setNodeProps(site, built.id, built.root.id, 'desktop', {
      logoTone: 'original',
      logoHeight: 56,
    });
    const section = site.sections[0]!;
    expect(extractContent(section.root).logoLook).toEqual({ tone: 'original', height: 56 });
    const swapped = swapLayout(section, 'logos.marquee')!;
    expect(swapped.root.props).toMatchObject({ logoTone: 'original', logoHeight: 56 });
  });

  it('set the variables the logos read, in the stylesheet', () => {
    const built = buildSection('logos.row', { logoLook: { tone: 'original', height: 48 } });
    const site = siteOf(built);
    const page = renderSitePage(site, 'p1');
    expect(page.css).toContain('--ls-logo-h:48px');
    expect(page.css).toContain('--ls-logo-f:none');
    expect(page.css).toContain('.ls-lgo{');
  });

  it('leave the logo rules off a page that draws no logo picture', () => {
    expect(baseCss({ motion: true })).not.toContain('.ls-lgo');
    const site = siteOf(buildSection('logos.row', { items: [{ title: 'Words Only' }] }));
    expect(renderSitePage(site, 'p1').css).not.toContain('.ls-lgo{');
  });
});

describe('a marquee', () => {
  it('repeats its logos, hidden from reading and tabbing, on a published page and the canvas alike', () => {
    const site = siteOf(buildSection('logos.marquee'));
    const s = site.sections[0]!;
    // The editor runs it too (section-library.md "Logos"), so it draws the repeat that joins the row up.
    for (const html of [renderSectionHtml(site, s), renderSectionHtml(site, s, { editor: true })]) {
      expect(html.match(/class="ls-mq-run"/g)).toHaveLength(2);
      expect(html).toContain('<div class="ls-mq-run" aria-hidden="true" inert>');
      expect(html).not.toContain('ls-mq-still');
    }
  });

  it('moves only where motion is allowed, and stands still under reduced motion', () => {
    const still = baseCss({ motion: false, logos: true });
    expect(still).not.toContain('animation:ls-mq');
    const moving = baseCss({ motion: true, logos: true });
    expect(moving).toMatch(/prefers-reduced-motion: no-preference\)\{[^@]*animation:ls-mq/);
    expect(moving).toContain('animation-play-state:paused');
  });
});

describe('the reader', () => {
  it('keeps valid logo props, drops the rest and holds a height to 20 to 96', () => {
    expect(
      parseProps({
        logo: true,
        mark: 'orbit',
        logoTone: 'original',
        logoHeight: 40,
        ruled: true,
        marquee: true,
      }),
    ).toEqual({
      logo: true,
      mark: 'orbit',
      logoTone: 'original',
      logoHeight: 40,
      ruled: true,
      marquee: true,
    });
    expect(parseProps({ logo: 'yes', mark: 'acme', logoTone: 'loud' })).toEqual({});
    expect(parseProps({ logoHeight: 500 })).toEqual({ logoHeight: 96 });
    expect(parseProps({ logoHeight: 37.6 })).toEqual({ logoHeight: 38 });
  });
});
