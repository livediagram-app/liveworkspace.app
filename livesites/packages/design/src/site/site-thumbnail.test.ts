// A site's picture for its previews (docs/specs/006-design/design-snapshots.md "Site tabs").
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { defaultSiteTheme, htmlToXhtml, siteThumbnailSvg, type Site, type SiteNode } from './index';

/** Whether `xml` is well formed enough for a picture's parser: every tag closed in order, every attribute quoted,
 *  no bare ampersand. */
function wellFormed(xml: string): string | null {
  const body = xml.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');
  if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(body)) return 'bare &';
  const stack: string[] = [];
  const tag = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s=>/]+="[^"]*")*)\s*(\/?)>|<[^>]*>/g;
  for (const m of body.matchAll(tag)) {
    if (!m[2]) return `bad tag ${m[0].slice(0, 60)}`;
    if (m[1]) {
      if (stack.pop() !== m[2]) return `unbalanced </${m[2]}>`;
    } else if (!m[4]) stack.push(m[2]);
  }
  return stack.length ? `unclosed <${stack.at(-1)}>` : null;
}

const node = (
  id: string,
  type: SiteNode['type'],
  props: SiteNode['props'] = {},
  children?: SiteNode[],
): SiteNode => ({
  id,
  type,
  props,
  ...(children ? { children } : {}),
});

const site: Site = {
  v: 1,
  settings: { name: 'Spoke & Chain', language: 'en-GB' },
  theme: defaultSiteTheme(),
  pages: [
    { id: 'about', route: '/about', title: 'About' },
    { id: 'home', route: '/', title: 'Home' },
  ],
  sections: [
    {
      id: 's1',
      pageId: 'home',
      kind: 'hero',
      root: node('r1', 'section', {}, [
        node('h', 'text', { text: 'Bikes & brakes <fixed>', textStyle: 'h1' }),
        node('i1', 'image', { src: '/api/images/abc', alt: 'A bike' }),
        node('i2', 'image', { art: 'sun' }),
        node('f', 'field', { fieldKind: 'email', placeholder: 'you@example.com' }),
        node('d', 'divider'),
      ]),
    },
    {
      id: 's2',
      pageId: 'about',
      kind: 'text',
      root: node('r2', 'section', {}, [node('t', 'text', { text: 'About us' })]),
    },
  ],
};

describe('a site’s picture', () => {
  it('draws the home page at Desktop, well formed, over the theme and the name', () => {
    const svg = siteThumbnailSvg(site)!;
    expect(wellFormed(svg)).toBeNull();
    expect(svg).toContain('width="1440" height="900"');
    expect(svg).toContain('Bikes &amp; brakes &lt;fixed&gt;');
    expect(svg).not.toContain('About us');
    expect(svg).toContain('<foreignObject');
    // The plain card under the page: the site's name in its colours.
    expect(svg).toMatch(/<text[^>]*>Spoke &amp; Chain<\/text>/);
    // An address a picture cannot load draws as art.
    expect(svg).not.toContain('/api/images/abc');
  });

  it('inlines the pictures it is given', () => {
    const data = 'data:image/png;base64,AAAA';
    const svg = siteThumbnailSvg(site, {
      resolvePicture: (src) => (src === '/api/images/abc' ? data : null),
    })!;
    expect(svg).toContain(`src="${data}"`);
    expect(wellFormed(svg)).toBeNull();
  });

  it('is nothing for a site with no pages', () => {
    expect(siteThumbnailSvg({ ...site, pages: [] })).toBeNull();
  });

  it('makes HTML well-formed XHTML', () => {
    expect(htmlToXhtml('<input type=text readonly><img src="a" alt="b"><br>')).toBe(
      '<input type="text" readonly="readonly" /><img src="a" alt="b" /><br />',
    );
    expect(htmlToXhtml('<svg viewBox="0 0 1 1"><path d="M0 0"/></svg>')).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0" /></svg>',
    );
    expect(htmlToXhtml('a&nbsp;b & c &amp; d')).toBe('a&#160;b &amp; c &amp; d');
  });

  it('keeps the first of a repeated attribute and reads spaced and quoted values', () => {
    expect(htmlToXhtml('<p class="x" CLASS=y id = "z"\n>')).toBe('<p class="x" id="z">');
    expect(htmlToXhtml("<a b='x'/>")).toBe("<a b='x' />");
    expect(htmlToXhtml('<svg xmlns="q" viewBox="0 0 1 1"/>')).toBe(
      '<svg xmlns="q" viewBox="0 0 1 1" />',
    );
  });

  it('reads a quote that does not end its attribute as part of an unquoted value', () => {
    expect(htmlToXhtml('<a b="x>')).toBe('<a b="x>');
    expect(htmlToXhtml('<a b="x"y>')).toBe('<a b="x"y>');
  });

  it('leaves alone what is no start tag', () => {
    for (const text of ['<a b=>', '<a b/c>', '<1> </p> <', '<a <b ='])
      expect(htmlToXhtml(text)).toBe(text);
  });

  it('stays linear on a long tag that never closes', () => {
    const unclosed = `<A\t!=${'""\t!='.repeat(10_000)}`;
    const nested = `${'<a '.repeat(20_000)}=`;
    const quotes = `<a b='${" c='".repeat(10_000)}`;
    for (const html of [unclosed, nested, quotes]) {
      let out = '';
      expect(cpuMsOf(() => (out = htmlToXhtml(html)))).toBeLessThan(cpuBudgetMs(200));
      expect(out.length).toBeGreaterThan(0);
    }
  });
});
