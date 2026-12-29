// The Connected gallery's layouts (docs/specs/050-connected-content/connected-content.md "Layouts"): six Shows a
// kind, each one variant, the variant and the link's Show moving together.
import { describe, expect, it } from 'vitest';
import {
  ARTICLES_SHOWS,
  DESIGN_SHOWS,
  DOCS_SHOWS,
  FORM_SHOWS,
  type SectionSource,
  type Site,
} from '@livesites/design/site';
import { blankSite } from './site-template';
import {
  CONNECTED_LIBRARY_KINDS,
  CONNECTED_SHOWS,
  buildSection,
  connectSection,
  connectedShowOf,
  connectedVariantOf,
  disconnectedSection,
  swapLayout,
  variantsOf,
} from './index';

const SHOWS = {
  articles: ARTICLES_SHOWS,
  docs: DOCS_SHOWS,
  form: FORM_SHOWS,
  design: DESIGN_SHOWS,
} as const;

const siteItem: SectionSource = {
  kind: 'design',
  app: 'livedesign',
  itemId: 'd',
  name: 'Work',
  tabId: 't',
  pages: [],
  show: 'gallery',
};

describe('the Connected gallery', () => {
  it('has at least six layouts a kind, each a different Show the kind draws', () => {
    for (const { kind } of CONNECTED_LIBRARY_KINDS) {
      const variants = variantsOf(kind);
      expect(variants.length, kind).toBeGreaterThanOrEqual(6);
      const shows = variants.map((v) => CONNECTED_SHOWS[v.id]);
      expect(new Set(shows).size, kind).toBe(variants.length);
      for (const show of shows) expect(SHOWS[kind] as readonly string[]).toContain(show);
      // The id sections were stored with before Shows stays the kind's first.
      expect(variants[0]!.id).toBe(`${kind}.connected`);
    }
  });

  it('names the variant for a Show, and none for Grid, which has no card', () => {
    expect(connectedVariantOf('articles', 'magazine')).toBe('articles.magazine');
    expect(connectedVariantOf('articles', 'grid')).toBeUndefined();
    expect(connectedShowOf('docs.help')).toBe('help');
    expect(connectedShowOf('hero.split')).toBeUndefined();
  });

  it("moves the link's Show with a swap to another Look", () => {
    const section = { ...buildSection('design.connected'), pageId: 'p', source: siteItem };
    const swapped = swapLayout(section, 'design.mosaic')!;
    expect(swapped.variant).toBe('design.mosaic');
    expect(swapped.source).toMatchObject({ show: 'mosaic', itemId: 'd' });
  });

  it("sets the section's variant to its link's Show on connect", () => {
    const s0 = blankSite();
    const section = { ...buildSection('design.connected'), pageId: s0.pages[0]!.id };
    const site: Site = { ...s0, sections: [...s0.sections, section] };
    const linked = connectSection(site, section.id, { ...siteItem, show: 'browser' });
    expect(linked.sections.find((s) => s.id === section.id)).toMatchObject({
      variant: 'design.browser',
      source: { show: 'browser' },
    });
    // Docs with no Show is Sidebar, the kind's first.
    const docs = { ...buildSection('docs.help'), pageId: s0.pages[0]!.id };
    const withDocs: Site = { ...s0, sections: [...s0.sections, docs] };
    const plain = connectSection(withDocs, docs.id, {
      kind: 'docs',
      app: 'liveknowledge',
      itemId: 'kb',
      name: 'Help',
    });
    expect(plain.sections.find((s) => s.id === docs.id)?.variant).toBe('docs.connected');
  });

  it('leaves each Show as the ordinary layout closest to it on Disconnect', () => {
    const links = { formHref: (c: string) => `https://example.com/form/${c}` };
    const articles = (show: (typeof ARTICLES_SHOWS)[number]) =>
      disconnectedSection(
        {
          ...buildSection('articles.connected'),
          pageId: 'p',
          source: {
            kind: 'articles',
            app: 'livedocuments',
            itemId: 'a',
            name: 'Journal',
            show,
            count: 3,
          },
        },
        {
          kind: 'articles',
          name: 'Journal',
          version: 'v',
          articles: [
            {
              id: 'a1',
              slug: 'a1',
              title: 'One',
              excerpt: 'First words.',
              html: '<p>x</p>',
              words: 1,
              minutes: 1,
              publishedAt: 0,
              updatedAt: 0,
              author: null,
              cover: null,
            },
          ],
        },
        links,
      ).variant;
    expect(articles('index')).toBe('work.index');
    expect(articles('carousel')).toBe('work.carousel');
    expect(articles('magazine')).toBe('work.feature');
    expect(articles('latest')).toBe('work.grid');
    const gallery = disconnectedSection(
      {
        ...buildSection('design.mosaic'),
        pageId: 'p',
        source: { ...siteItem, show: 'mosaic' },
      },
      {
        kind: 'design',
        name: 'Work',
        version: 'v',
        pages: [{ id: 'a', name: 'Home', src: 'x', width: 1, height: 1 }],
      },
      links,
    );
    expect(gallery.variant).toBe('gallery.mosaic');
  });
});
