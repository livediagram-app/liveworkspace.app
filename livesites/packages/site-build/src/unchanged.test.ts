// A site nobody has changed is published as it was (docs/specs/040-publishing/publishing.md): one stored before a header
// could stay in view, a feature had a detail and a section had a Pictures choice, built by today's code against the page
// and the stylesheet it was published as. Only the heading sizes differ, which changed for every site by design
// (docs/specs/030-site/theme-studio.md "Type"), and the header's place over the page, which an open menu needs on every
// site with a page transition ("Page Transitions").
import { describe, expect, it } from 'vitest';
import { parseSite, renderSitePage, type Site } from '@livesites/design/site';
import { buildSite } from './build';
import { bakeryInput } from './testing/build-input';
import { bakerySite } from './testing/fixture-site';
import before from './testing/site-before.json';

/** The page without the marks a long heading is sized by, and the stylesheet's own name (its content's hash). */
const page = (html: string) =>
  html.replace(/ ls-long(?:er)?\b/g, '').replace(/site\.[0-9a-f]+\.css/g, 'site.css');

/** The stylesheet without a heading's size, floor and line height, and the named header's place over the page. */
const looks = (css: string) =>
  css
    .replace('view-transition-name:ls-header;z-index:20', 'view-transition-name:ls-header')
    .replace(/--ls-t-(?:display|h[123])-(?:fs|fl|lh):[^;}]+;?/g, '')
    .replace(/font-size:(?:var\(--ls-t-[a-z0-9]+-fs\)|max\(var\(--ls-t-[^;}]+)/g, 'font-size:*')
    .replace(/\.ls-site \.ls-long(?:er)?\{[^}]*\}\s*/g, '')
    .replace(/\s+/g, ' ')
    .replace(/([{}])/g, '$1\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

async function published(site: Site) {
  const { files } = await buildSite(bakeryInput({ render: renderSitePage }, site));
  const text = (named: RegExp) => {
    const { body } = files.find((f) => named.test(f.path))!;
    return typeof body === 'string' ? body : new TextDecoder().decode(body);
  };
  return { html: text(/^index\.html$/), css: text(/^_assets\/site\..*\.css$/) };
}

/** The stored site, read as the editor and the publish read one. */
const saved = () => parseSite(JSON.parse(before.site), bakerySite().theme)!;

describe('a site from before', () => {
  it('is published as the same page and the same styles, but for the heading sizes and the header’s layer', async () => {
    const now = await published(saved());
    expect(page(now.html)).toBe(page(before.html));
    expect(looks(now.css)).toEqual(looks(before.css));
    // What was never drawn is not drawn now.
    expect(before.site).toContain('2018 to 2022');
    expect(now.html).not.toContain('2018 to 2022');
  });

  it('sizes no heading past the most', async () => {
    const { css } = await published(saved());
    const most = (id: string) =>
      Number(new RegExp(`--ls-t-${id}-fs:clamp\\([^;}]*, ([\\d.]+)px\\)`).exec(css)![1]);
    expect(most('display')).toBeLessThanOrEqual(64);
    expect(most('h1')).toBeLessThanOrEqual(46);
    expect(most('h2')).toBeLessThanOrEqual(38);
    expect(most('h3')).toBeLessThanOrEqual(29);
  });
});
