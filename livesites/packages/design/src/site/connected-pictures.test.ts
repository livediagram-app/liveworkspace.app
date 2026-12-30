// Diagrams, Slides and Infographics drawn (docs/specs/050-connected-content/connected-content.md "Diagrams",
// "Slides", "Infographics"): every Show, the scripts' hooks, the editor's inert controls, escaping and no script.
import type { ConnectedContent, ConnectedPicture } from '@liveworkspace/connected-content';
import { describe, expect, it } from 'vitest';
import {
  connectedCss,
  DECK_SHOWS,
  defaultSiteTheme,
  DIAGRAM_SHOWS,
  INFOGRAPHIC_SHOWS,
  parseSource,
  renderSitePage,
  type SectionSource,
  type Site,
} from './index';

// A published page draws the build's own file; a `data:` SVG is the editor's alone.
const SVG = '/_assets/diagram.0a1b2c.svg';
const pic = (id: string, name: string): ConnectedPicture => ({
  id,
  name,
  src: SVG,
  width: 800,
  height: 500,
});

function draw(source: SectionSource, content: ConnectedContent, editor = false): string {
  const site: Site = {
    v: 1,
    settings: { name: 'Studio' },
    theme: defaultSiteTheme(),
    pages: [{ id: 'home', route: '/', title: 'Home' }],
    sections: [
      {
        id: 'sx',
        pageId: 'home',
        kind: source.kind,
        source,
        root: {
          id: 'r',
          type: 'section',
          props: {},
          children: [{ id: 'h', type: 'text', props: { text: 'Our System', textStyle: 'h2' } }],
        },
      },
    ],
  };
  return renderSitePage(site, 'home', { connected: { sx: content }, editor }).html;
}

const diagram = (show: (typeof DIAGRAM_SHOWS)[number], tabs = ['t1', 't2']): SectionSource => ({
  kind: 'diagram',
  app: 'livediagram',
  itemId: 'dg1',
  name: 'Platform',
  tabs,
  show,
});
const diagramContent: ConnectedContent = {
  kind: 'diagram',
  name: 'Platform',
  tabs: [pic('t1', 'Checkout <Flow>'), pic('t2', 'Data Model')],
  version: 'v',
};

const noScript = (html: string) => {
  expect(html).not.toMatch(/<script/i);
  expect(html).not.toMatch(/\son[a-z]+=/i);
};

describe('Diagrams', () => {
  it('draws every Show with the tab as a picture, escaped', () => {
    for (const show of DIAGRAM_SHOWS) {
      const html = draw(diagram(show), diagramContent);
      expect(html).toContain('<img src="/_assets/diagram.0a1b2c.svg"');
      expect(html).toContain('Checkout &lt;Flow&gt;, a diagram');
      expect(html).not.toContain('Checkout <Flow>');
      noScript(html);
    }
  });

  it('keeps the chosen order and leaves out a tab that is gone', () => {
    const html = draw(diagram('gallery', ['t2', 'gone', 't1']), diagramContent);
    expect(html.indexOf('Data Model')).toBeLessThan(html.indexOf('Checkout'));
  });

  it('draws one tab for Full Width, Framed, Split and Zoomable', () => {
    for (const show of ['full', 'framed', 'split', 'zoom'] as const)
      expect(draw(diagram(show), diagramContent)).not.toContain('Data Model');
  });

  it('gives Zoomable its hooks, hidden until the script is ready, and drawn inert in the editor', () => {
    const live = draw(diagram('zoom'), diagramContent);
    expect(live).toContain('data-zoom');
    expect(live).toContain('data-zoom-in');
    expect(live).toContain('data-zoom-fit');
    expect(live).not.toContain('data-ready');
    const editor = draw(diagram('zoom'), diagramContent, true);
    expect(editor).toContain('data-ready');
    expect(editor).toContain(' inert');
  });

  it('draws Tabs as radio buttons over a panel each, the first checked', () => {
    const html = draw(diagram('tabs'), diagramContent);
    expect(html.match(/type="radio"/g)).toHaveLength(2);
    expect(html).toContain('name="dg-sx"');
    expect(html).toMatch(/id="dg-sx-0" checked/);
    expect(html.match(/class="ls-cx-tab-panel"/g)).toHaveLength(2);
  });

  it('draws a read’s `data:` SVG in the editor only', () => {
    const data = `data:image/svg+xml;base64,${btoa('<svg xmlns="http://www.w3.org/2000/svg"/>')}`;
    const read = {
      ...diagramContent,
      tabs: [{ ...pic('t1', 'A'), src: data }],
    } as ConnectedContent;
    expect(draw(diagram('full'), read, true)).toContain(`src="${data}"`);
    expect(draw(diagram('full'), read)).not.toContain('data:image');
  });

  it('says so when no tab is left', () => {
    const none = { ...diagramContent, tabs: [] };
    expect(draw(diagram('full'), none, true)).toContain('This diagram has no tabs to show.');
    expect(draw(diagram('full'), none)).toContain('Nothing to show yet.');
  });

  it('lays Split out beside the section’s own words', () => {
    const css = connectedCss(['diagram']);
    expect(css).toContain('.ls-cx-px-split');
    expect(draw(diagram('split'), diagramContent)).toContain('ls-cx-px-split');
  });

  it('parses a link, keeping 1 to 12 tabs', () => {
    expect(parseSource('diagram', diagram('tabs'))).toMatchObject({
      tabs: ['t1', 't2'],
      show: 'tabs',
    });
    expect(parseSource('diagram', { ...diagram('full'), tabs: [] })).toBeUndefined();
    expect(parseSource('diagram', { ...diagram('full'), show: 'odd' })).toMatchObject({
      show: 'full',
    });
  });
});

const deck = (show: (typeof DECK_SHOWS)[number], slide?: string): SectionSource => ({
  kind: 'deck',
  app: 'livedocuments',
  itemId: 'dk1',
  name: 'Pitch',
  ...(slide ? { slide } : {}),
  show,
});
const deckContent: ConnectedContent = {
  kind: 'deck',
  name: 'Pitch',
  slides: [
    { ...pic('p1', 'Welcome'), notes: 'Say hello.\n\nThen <the> plan.' },
    pic('p2', ''),
    pic('p3', 'Thanks'),
  ],
  version: 'v',
};

describe('Slides', () => {
  it('draws every Show', () => {
    for (const show of DECK_SHOWS) {
      const html = draw(deck(show), deckContent);
      expect(html).toContain('<img src="/_assets/diagram.0a1b2c.svg"');
      noScript(html);
    }
  });

  it('names an unnamed slide by its place', () => {
    expect(draw(deck('grid'), deckContent)).toContain('alt="Slide 2 of 3"');
  });

  it('gives the Slideshow its arrows, dots and count, hidden until ready', () => {
    const html = draw(deck('slideshow'), deckContent);
    expect(html).toContain('data-deck');
    expect(html).toContain('data-deck-prev');
    expect(html).toContain('data-deck-next');
    expect(html.match(/data-deck-dot=/g)).toHaveLength(3);
    expect(html).toContain('1 / 3');
    expect(html).toContain('aria-current="true"');
    expect(draw(deck('split'), deckContent)).toContain('data-deck-next');
  });

  it('draws Featured with its notes as paragraphs, escaped, and only Featured', () => {
    const html = draw(deck('featured'), deckContent);
    expect(html).toContain('Speaker Notes');
    expect(html).toContain('<p>Say hello.</p><p>Then &lt;the&gt; plan.</p>');
    expect(draw(deck('grid'), deckContent)).not.toContain('Say hello');
    const third = draw(deck('featured', 'p3'), deckContent);
    expect(third).toContain('alt="Thanks"');
    expect(third).not.toContain('Speaker Notes');
  });
});

const info = (show: (typeof INFOGRAPHIC_SHOWS)[number]): SectionSource => ({
  kind: 'infographic',
  app: 'livedocuments',
  itemId: 'ig1',
  name: 'Annual Report',
  show,
});
const infoContent: ConnectedContent = {
  kind: 'infographic',
  name: 'Annual Report',
  pages: [pic('a', 'Our Year'), pic('b', '')],
  version: 'v',
};

describe('Infographics', () => {
  it('draws every Show', () => {
    for (const show of INFOGRAPHIC_SHOWS) {
      const html = draw(info(show), infoContent);
      expect(html).toContain('<img src="/_assets/diagram.0a1b2c.svg"');
      noScript(html);
    }
  });

  it('opens a Lightbox by its anchor, with a way back, and links nothing in the editor', () => {
    const html = draw(info('lightbox'), infoContent);
    expect(html).toContain('href="#lb-sx-0"');
    expect(html).toContain('id="lb-sx-1"');
    expect(html).toContain('href="#lbt-sx-0"');
    const editor = draw(info('lightbox'), infoContent, true);
    expect(editor).not.toContain('href="#lb-');
  });

  it('names a page with no name by its document', () => {
    expect(draw(info('gallery'), infoContent)).toContain('alt="Annual Report"');
  });

  it('draws a Scroll Panel the keyboard can scroll', () => {
    expect(draw(info('scroll'), infoContent)).toMatch(/class="ls-cx-scroll"[^>]*tabindex="0"/);
  });
});
