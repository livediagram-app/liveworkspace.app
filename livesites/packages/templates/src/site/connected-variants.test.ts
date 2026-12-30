// The Connected gallery's layouts (docs/specs/050-connected-content/connected-content.md "Layouts"): six Shows a
// kind, each one variant, the variant and the link's Show moving together.
import { describe, expect, it } from 'vitest';
import {
  ARTICLES_SHOWS,
  CARDS_SHOWS,
  DECK_SHOWS,
  DESIGN_SHOWS,
  DIAGRAM_SHOWS,
  DOCS_SHOWS,
  FORM_SHOWS,
  INFOGRAPHIC_SHOWS,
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
  diagram: DIAGRAM_SHOWS,
  cards: CARDS_SHOWS,
  deck: DECK_SHOWS,
  infographic: INFOGRAPHIC_SHOWS,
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

  it('offers Diagrams, Cards, Slides and Infographics, every Show of each a card', () => {
    for (const kind of ['diagram', 'cards', 'deck', 'infographic'] as const) {
      expect(
        CONNECTED_LIBRARY_KINDS.some((k) => k.kind === kind),
        kind,
      ).toBe(true);
      expect(variantsOf(kind).length, kind).toBe(SHOWS[kind].length);
    }
    expect(connectedShowOf('cards.checklist')).toBe('checklist');
    expect(connectedVariantOf('deck', 'slideshow')).toBe('deck.connected');
  });

  it('swaps a Menu to a List with no part it did not show', () => {
    const menu = {
      ...buildSection('cards.menu'),
      pageId: 'p',
      source: {
        kind: 'cards' as const,
        app: 'liveplanner' as const,
        itemId: 'plan',
        name: 'Menu',
        sort: 'board' as const,
        count: 0,
        show: 'menu' as const,
      },
    };
    expect(swapLayout(menu, 'cards.list')!.source).toMatchObject({
      show: 'list',
      slots: { subtitle: '', picture: '', date: '' },
    });
  });

  it('leaves a Menu of cards as a Price List, and a diagram as a gallery of frames', () => {
    const links = { formHref: (c: string) => `https://example.com/form/${c}` };
    const menu = disconnectedSection(
      {
        ...buildSection('cards.menu'),
        pageId: 'p',
        source: {
          kind: 'cards',
          app: 'liveplanner',
          itemId: 'plan',
          name: 'Menu',
          sort: 'board',
          count: 0,
          show: 'menu',
        },
      },
      {
        kind: 'cards',
        name: 'Menu',
        version: 'v',
        fields: [
          { id: 'title', label: 'Title', kind: 'text' },
          { id: 'description', label: 'Description', kind: 'longtext' },
          { id: 'f-price', label: 'Price', kind: 'currency' },
        ],
        slots: { title: 'title', body: 'description', price: 'f-price' },
        total: 1,
        columns: [{ status: 'mains', name: 'Mains' }],
        cards: [
          {
            id: 'c1',
            status: 'mains',
            done: false,
            values: { title: 'Apple Tart', description: 'Warm, with cream.', 'f-price': '£8.00' },
          },
        ],
      },
      links,
    );
    expect(menu.kind).toBe('pricing');
    expect(menu.variant).toBe('pricing.menu');
    const words = JSON.stringify(menu.root);
    expect(words).toContain('Apple Tart');
    expect(words).toContain('£8.00');
    expect(words).toContain('Warm, with cream.');
    const diagram = disconnectedSection(
      {
        ...buildSection('diagram.gallery'),
        pageId: 'p',
        source: {
          kind: 'diagram',
          app: 'livediagram',
          itemId: 'd',
          name: 'Platform',
          tabs: ['t1'],
          show: 'gallery',
        },
      },
      {
        kind: 'diagram',
        name: 'Platform',
        version: 'v',
        tabs: [{ id: 't1', name: 'Checkout Flow', src: 'x', width: 1, height: 1 }],
      },
      links,
    );
    expect(diagram.variant).toBe('gallery.grid');
    expect(JSON.stringify(diagram.root)).toContain('Checkout Flow');
  });
});
