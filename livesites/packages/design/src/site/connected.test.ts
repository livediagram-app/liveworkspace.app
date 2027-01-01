// Connected sections in the model and the renderer (docs/specs/050-connected-content/blueprints/model-and-render.md).
import { fixtureReader } from '@liveworkspace/connected-content';
import { FORM_SHORT_ANSWER_MAX } from '@liveworkspace/model-core/form-answer-limits';
import { describe, expect, it } from 'vitest';
import {
  ARTICLES_SHOWS,
  DESIGN_SHOWS,
  DOCS_SHOWS,
  FORM_SHOWS,
  defaultSiteTheme,
  docsBase,
  parseSite,
  parseSource,
  postsBase,
  renderSitePage,
  type SectionSource,
  type Site,
  type SiteSection,
} from './index';

const root = (id: string, heading?: string): SiteSection['root'] => ({
  id,
  type: 'section',
  props: {},
  children: heading
    ? [{ id: `${id}h`, type: 'text', props: { text: heading, textStyle: 'h2' } }]
    : [],
});

const articles: SectionSource = {
  kind: 'articles',
  app: 'livedocuments',
  itemId: 'folder_journal',
  name: 'Journal',
  folder: true,
  show: 'grid',
  count: 0,
  postPageId: 'post',
};

function site(sections: SiteSection[], pages?: Site['pages']): Site {
  return {
    v: 1,
    settings: { name: 'Harbour & Hearth' },
    theme: defaultSiteTheme(),
    pages: pages ?? [
      { id: 'home', route: '/', title: 'Home' },
      { id: 'journal', route: '/journal', title: 'Journal' },
      { id: 'post', route: '/journal/[slug]', title: 'Journal Post', nav: false },
      { id: 'help', route: '/help', title: 'Help' },
      { id: 'contact', route: '/contact', title: 'Contact' },
    ],
    sections,
  };
}

const reader = fixtureReader();
const read = (s: SectionSource) => reader.read(s);

describe('the link', () => {
  it('keeps a well-formed source on its own kind only', () => {
    expect(parseSource('articles', articles)).toEqual(articles);
    expect(parseSource('docs', articles)).toBeUndefined();
    expect(parseSource('articles', { ...articles, app: 'livedesign' })).toBeUndefined();
    expect(parseSource('articles', { ...articles, itemId: '../x' })).toBeUndefined();
    expect(parseSource('articles', { ...articles, count: 900 })).toMatchObject({ count: 60 });
    expect(parseSource('articles', { ...articles, show: 'slideshow' })).toMatchObject({
      show: 'latest',
    });
    expect(parseSource('articles', { ...articles, show: 'carousel' })).toMatchObject({
      show: 'carousel',
    });
  });

  it('keeps a Docs or Forms Show it knows, and leaves out one it does not', () => {
    const docs = { kind: 'docs', app: 'liveknowledge', itemId: 'kb', name: 'H' };
    expect(parseSource('docs', { ...docs, show: 'help' })).toMatchObject({ show: 'help' });
    expect(parseSource('docs', { ...docs, show: 'wiki' })).not.toHaveProperty('show');
    const form = {
      kind: 'form',
      app: 'liveplanner',
      itemId: 'p',
      name: 'F',
      tabId: 't',
      code: 'AbCdEfGhIjKlMnOpQrStUv',
    };
    expect(parseSource('form', { ...form, show: 'split' })).toMatchObject({ show: 'split' });
    expect(parseSource('form', { ...form, show: 'wizard' })).not.toHaveProperty('show');
    const siteItem = { ...form, kind: 'design', app: 'livedesign', pages: [] };
    expect(parseSource('design', { ...siteItem, show: 'mosaic' })).toMatchObject({
      show: 'mosaic',
    });
    expect(parseSource('design', { ...siteItem, show: 'deck' })).toMatchObject({ show: 'gallery' });
  });

  it('keeps a form source only with a real form code', () => {
    const form = {
      kind: 'form',
      app: 'liveplanner',
      itemId: 'p',
      name: 'F',
      tabId: 't',
      code: 'AbCdEfGhIjKlMnOpQrStUv',
    };
    expect(parseSource('form', form)).toMatchObject({ code: 'AbCdEfGhIjKlMnOpQrStUv' });
    expect(parseSource('form', { ...form, code: 'short' })).toBeUndefined();
  });

  it('caps a site at 12 pages', () => {
    const d = {
      kind: 'design',
      app: 'livedesign',
      itemId: 'd',
      name: 'D',
      tabId: 't',
      show: 'gallery',
    };
    expect(parseSource('design', { ...d, pages: ['a', 'a', 'b'] })).toMatchObject({
      pages: ['a', 'b'],
    });
    expect(
      parseSource('design', { ...d, pages: Array.from({ length: 13 }, (_, i) => `p${i}`) }),
    ).toBeUndefined();
  });

  it('survives parseSite, and a section that lost its source draws as not connected', () => {
    const s = site([
      { id: 'sa', pageId: 'journal', kind: 'articles', root: root('ra'), source: articles },
    ]);
    const parsed = parseSite(JSON.parse(JSON.stringify(s)), defaultSiteTheme())!;
    expect(parsed.sections[0]!.source).toEqual(articles);
    const broken = parseSite(
      {
        ...s,
        sections: [{ ...s.sections[0], source: { kind: 'articles' } }],
      },
      defaultSiteTheme(),
    )!;
    expect(broken.sections[0]!.source).toBeUndefined();
    expect(renderSitePage(broken, 'journal', { editor: true }).html).toContain('Not connected yet');
  });

  it('names where posts and docs pages go', () => {
    const sa: SiteSection = {
      id: 'sa',
      pageId: 'journal',
      kind: 'articles',
      root: root('ra'),
      source: articles,
    };
    const sd: SiteSection = { id: 'sd', pageId: 'home', kind: 'docs', root: root('rd') };
    expect(postsBase(site([sa]), sa)).toBe('/journal');
    expect(
      postsBase(site([sa]), {
        ...sa,
        source: { ...articles, postPageId: 'help' },
      }),
    ).toBeNull();
    expect(docsBase(site([sd]), sd)).toBe('/docs');
    expect(docsBase(site([sd]), { ...sd, pageId: 'help' })).toBe('/help');
  });
});

describe('drawing', () => {
  it('draws a skeleton while a read runs, and the reason when it failed', () => {
    const s = site([
      { id: 'sa', pageId: 'journal', kind: 'articles', root: root('ra'), source: articles },
    ]);
    expect(renderSitePage(s, 'journal', { connected: { sa: 'loading' } }).html).toContain(
      'aria-busy="true"',
    );
    const connected = { sa: { error: "You can't open <this>" } };
    const failed = renderSitePage(s, 'journal', { connected, editor: true }).html;
    expect(renderSitePage(s, 'journal', { connected }).html).toContain('Nothing to show yet.');
    expect(failed).toContain('You can&#39;t open &lt;this&gt;');
  });

  it('lists articles with links to their posts, and draws a post with one h1', async () => {
    const content = await read(articles);
    const s = site([
      {
        id: 'sa',
        pageId: 'journal',
        kind: 'articles',
        root: root('ra', 'From the Journal'),
        source: articles,
      },
    ]);
    const list = renderSitePage(s, 'journal', { connected: { sa: content } });
    expect(list.html).toContain('href="/journal/what-we-are-baking-this-winter"');
    expect(list.html).toContain('href="/journal/feed.xml"');
    expect(list.css).toContain('.ls-cx-posts');
    const post = renderSitePage(s, 'post', {
      connected: { sa: content },
      item: { sectionId: 'sa', itemId: 'doc_winter_menu' },
    });
    expect(post.html.match(/<h1/g)).toHaveLength(1);
    expect(post.html).toContain('What We Are Baking This Winter</h1>');
    expect(post.html).toContain('min read');
    expect(post.html).toContain('<div class="ls-prose">');
    expect(post.title).toBe('What We Are Baking This Winter | Harbour & Hearth');
    expect(post.description).toMatch(/^The ovens run hotter/);
    expect(post.css).toContain('.ls-prose');
    // The writing's pictures, laid out by the prose rules; the cover drawn once above them.
    expect(post.html).toContain('class="zone zone-picture align-center wrap-right"');
    expect(post.html.match(/ls-cx-cover-lg/g)).toHaveLength(1);
    expect(post.css).toContain('.ls-prose .wrap-right{float:right');
    // On a phone a picture beside the writing goes full width under it, outranking its float and its own width.
    expect(post.css).toMatch(
      /@container [^{]+\(max-width: \d+px\)\{[^]*\.ls-prose \.zone:is\(\.wrap-left,\.wrap-right\)\{float:none;width:100%;max-width:100%/,
    );
    const oven = renderSitePage(s, 'post', {
      connected: { sa: content },
      item: { sectionId: 'sa', itemId: 'doc_new_oven' },
    });
    // Its cover is the first of a row of pictures in its writing: drawn there, not again above.
    expect(oven.html).not.toContain('ls-cx-cover-lg');
    expect(oven.html).toContain('<span class="pics">');
  });

  for (const show of ARTICLES_SHOWS) {
    it(`draws Show ${show}`, async () => {
      const src = { ...articles, show } as SectionSource;
      const s = site([
        { id: 'sa', pageId: 'journal', kind: 'articles', root: root('ra'), source: src },
      ]);
      const page = renderSitePage(s, 'journal', { connected: { sa: await read(src) } });
      expect(page.html).toContain(`ls-cx-${show}`);
      // Each Show past the cards three across has rules of its own.
      if (show !== 'latest' && show !== 'grid') expect(page.css).toContain(`.ls-cx-${show}`);
    });
  }

  it('draws Index as dates and titles with no first words, and Carousel as a scrolling row', async () => {
    const at = async (show: 'index' | 'carousel') => {
      const src = { ...articles, show } as SectionSource;
      const s = site([
        { id: 'sa', pageId: 'journal', kind: 'articles', root: root('ra'), source: src },
      ]);
      return renderSitePage(s, 'journal', { connected: { sa: await read(src) } }).html;
    };
    const index = await at('index');
    expect(index).toContain('class="ls-cx-ix-date"');
    expect(index).not.toContain('ls-cx-excerpt');
    expect(await at('carousel')).toMatch(
      /class="ls-cx-carousel" role="group" aria-label="Articles" tabindex="0"/,
    );
  });

  for (const show of DOCS_SHOWS) {
    it(`draws Docs Show ${show}, its front page and an inner page`, async () => {
      const src: SectionSource = {
        kind: 'docs',
        app: 'liveknowledge',
        itemId: 'kb',
        name: 'Help',
        show,
      };
      const content = await read(src);
      const s = site([{ id: 'sd', pageId: 'help', kind: 'docs', root: root('rd'), source: src }]);
      const front = renderSitePage(s, 'help', { connected: { sd: content } }).html;
      const index = show === 'cards' || show === 'help' || show === 'contents';
      expect(front).toContain(index ? `ls-cx-docs-${show}` : 'ls-cx-tree');
      expect(front.match(/<h1/g)).toHaveLength(1);
      if (content.kind !== 'docs') throw new Error('kind');
      const inner = renderSitePage(s, 'help', {
        connected: { sd: content },
        item: { sectionId: 'sd', itemId: content.pages[1]!.id },
      }).html;
      // Past the front page every Show reads with its tree.
      expect(inner).toContain('ls-cx-tree');
      expect(inner).toContain('rel="prev"');
    });
  }

  it('draws one post, one page or a front page alone without an empty column or heading', async () => {
    const one: SectionSource = {
      kind: 'docs',
      app: 'liveknowledge',
      itemId: 'kb',
      name: 'H',
      show: 'contents',
    };
    const content = await read(one);
    if (content.kind !== 'docs') throw new Error('kind');
    const s = site([{ id: 'sd', pageId: 'help', kind: 'docs', root: root('rd'), source: one }]);
    const alone = renderSitePage(s, 'help', {
      connected: { sd: { ...content, pages: content.pages.slice(0, 1) } },
    });
    expect(alone.html).not.toContain('ls-cx-toc-label');
    // A lone post is a lead; a lone design page takes the row; a mosaic never crops a page.
    expect(alone.css).not.toContain('only-child');
    const css = renderSitePage(
      site([
        { id: 'sa', pageId: 'home', kind: 'articles', root: root('ra'), source: articles },
        {
          id: 'sg',
          pageId: 'home',
          kind: 'design',
          root: root('rg'),
          source: {
            kind: 'design',
            app: 'livedesign',
            itemId: 'd',
            name: 'D',
            tabId: 't',
            pages: [],
            show: 'mosaic',
          },
        },
      ]),
      'home',
    ).css;
    expect(css).toContain(':is(.ls-cx-grid,.ls-cx-latest,.ls-cx-carousel)>.ls-cx-card:only-child');
    expect(css).toContain('.ls-cx-mosaic>:only-child{grid-column:1/-1');
    expect(css).toMatch(/\.ls-cx-mosaic img\{[^}]*object-fit:contain/);
    expect(css).not.toMatch(/\.ls-cx-mosaic img\{[^}]*object-fit:cover/);
  });

  it('draws a Docs link with no Show as Sidebar, Focus with its tree folded', async () => {
    const base = { kind: 'docs', app: 'liveknowledge', itemId: 'kb', name: 'H' } as const;
    const draw = async (src: SectionSource) => {
      const s = site([{ id: 'sd', pageId: 'help', kind: 'docs', root: root('rd'), source: src }]);
      return renderSitePage(s, 'help', { connected: { sd: await read(src) } }).html;
    };
    expect(await draw(base)).toContain('<div class="ls-cx-docs"><aside');
    expect(await draw({ ...base, show: 'focus' })).toContain('class="ls-cx-tree ls-cx-fold"');
    expect(await draw({ ...base, show: 'rail' })).toMatch(/ls-cx-docs-rail"><article[^]*<aside/);
  });

  for (const show of FORM_SHOWS) {
    it(`draws Forms Show ${show}`, async () => {
      const src: SectionSource = {
        kind: 'form',
        app: 'liveplanner',
        itemId: 'plan_classes',
        name: 'Classes',
        tabId: 'tab_form',
        code: 'AbCdEfGhIjKlMnOpQrStUv',
        show,
      };
      const s = site([
        { id: 'sf', pageId: 'contact', kind: 'form', root: root('rf'), source: src },
      ]);
      const page = renderSitePage(s, 'contact', { connected: { sf: await read(src) } });
      expect(page.html).toContain(`class="ls-cx-form-wrap ls-cx-form-${show}"`);
      expect(page.html).toContain('action="/_form/AbCdEfGhIjKlMnOpQrStUv"');
      if (show !== 'stacked') expect(page.css).toContain(`.ls-cx-form-${show}`);
    });
  }

  for (const show of DESIGN_SHOWS) {
    it(`draws Sites Show ${show}`, async () => {
      const src: SectionSource = {
        kind: 'design',
        app: 'livedesign',
        itemId: 'design_brand',
        name: 'Brand',
        tabId: 't',
        pages: [],
        show,
      };
      const s = site([{ id: 'sg', pageId: 'home', kind: 'design', root: root('rg'), source: src }]);
      // The fixture's pages are inline SVG, drawn only in the editor.
      const page = renderSitePage(s, 'home', { editor: true, connected: { sg: await read(src) } });
      expect(page.html).toContain(`ls-cx-design ls-cx-${show}`);
      if (show !== 'gallery') expect(page.css).toContain(`.ls-cx-${show}`);
      if (show === 'browser') expect(page.html).toContain('ls-cx-window-bar');
      if (show === 'stack')
        expect(page.html).toContain('<span class="ls-cx-num" aria-hidden="true">01</span>');
    });
  }

  it('draws a docs page with its tree, Previous and Next, and links between pages', async () => {
    const src: SectionSource = {
      kind: 'docs',
      app: 'liveknowledge',
      itemId: 'kb_help',
      name: 'Help',
    };
    const content = await read(src);
    if (content.kind !== 'docs') throw new Error('kind');
    const s = site([
      { id: 'hero', pageId: 'help', kind: 'hero', root: root('rh', 'Welcome') },
      { id: 'sd', pageId: 'help', kind: 'docs', root: root('rd'), source: src },
    ]);
    const front = renderSitePage(s, 'help', { connected: { sd: content } });
    expect(front.html).toContain('aria-current="page">Welcome</a>');
    expect(front.html).toContain('href="/help/ordering-ahead"');
    expect(front.html).toContain('data-docs-search="/help/search.json"');
    const inner = renderSitePage(s, 'help', {
      connected: { sd: content },
      item: { sectionId: 'sd', itemId: 'kb_collect' },
    });
    expect(inner.html).not.toContain('data-section="hero"');
    expect(inner.html).toContain('rel="prev" href="/help/ordering-ahead"');
    expect(inner.html).toContain('rel="next" href="/help/allergens"');
    expect(inner.html.match(/<h1/g)).toHaveLength(1);
    expect(inner.title).toBe('Collecting Your Order | Harbour & Hearth');
  });

  it('draws a form natively, posting to the site, with honeypot and stamp, inert in the editor', async () => {
    const src: SectionSource = {
      kind: 'form',
      app: 'liveplanner',
      itemId: 'plan_classes',
      name: 'Classes',
      tabId: 'tab_form',
      code: 'AbCdEfGhIjKlMnOpQrStUv',
    };
    const content = await read(src);
    const s = site([{ id: 'sf', pageId: 'contact', kind: 'form', root: root('rf'), source: src }]);
    const html = renderSitePage(s, 'contact', { connected: { sf: content } }).html;
    expect(html).toContain('action="/_form/AbCdEfGhIjKlMnOpQrStUv"');
    expect(html).toContain('name="website"');
    expect(html).toContain('name="_ts"');
    expect(html).toContain(
      '<label for="f-sf-q_name"><span class="ls-cx-label">Your Name <span class="ls-cx-req">Required</span>',
    );
    expect(html).toContain('type="email" name="q.q_email" autocomplete="email" required');
    expect(html).toContain('id="form-sent-sf"');
    // A written answer's box stops at liveplanner's own limit (@liveworkspace/model-core/form-answer-limits).
    expect([...html.matchAll(/maxlength="(\d+)"/g)].map((m) => Number(m[1])).sort()).toEqual(
      expect.arrayContaining([FORM_SHORT_ANSWER_MAX]),
    );
    expect(html).not.toContain('maxlength="500"');
    expect(html).not.toContain('maxlength="10000"');
    expect(html).toContain('<select id="f-sf-q_level"');
    const editor = renderSitePage(s, 'contact', { editor: true, connected: { sf: content } }).html;
    expect(editor).not.toContain('action=');
    expect(editor).toContain('disabled');
  });

  it('draws design pages as pictures, inline SVG only in the editor', async () => {
    const src: SectionSource = {
      kind: 'design',
      app: 'livedesign',
      itemId: 'design_brand',
      name: 'Brand',
      tabId: 't',
      pages: [],
      show: 'showcase',
    };
    const content = await read(src);
    const s = site([{ id: 'sg', pageId: 'home', kind: 'design', root: root('rg'), source: src }]);
    expect(renderSitePage(s, 'home', { editor: true, connected: { sg: content } }).html).toContain(
      'src="data:image/svg+xml;base64,',
    );
    expect(renderSitePage(s, 'home', { connected: { sg: content } }).html).not.toContain(
      'data:image/svg',
    );
  });

  it('writes no script and no inline handler', async () => {
    const all = await Promise.all([
      read(articles),
      read({ kind: 'docs', app: 'liveknowledge', itemId: 'kb', name: 'H' }),
    ]);
    const s = site([
      { id: 'sa', pageId: 'journal', kind: 'articles', root: root('ra'), source: articles },
      {
        id: 'sd',
        pageId: 'help',
        kind: 'docs',
        root: root('rd'),
        source: { kind: 'docs', app: 'liveknowledge', itemId: 'kb', name: 'H' },
      },
    ]);
    for (const page of ['journal', 'help']) {
      const html = renderSitePage(s, page, { connected: { sa: all[0], sd: all[1] } }).html;
      expect(html).not.toMatch(/<script|\son[a-z]+=/i);
    }
  });
});
