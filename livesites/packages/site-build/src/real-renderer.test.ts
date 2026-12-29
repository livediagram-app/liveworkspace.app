// The build over the site model's own renderer (`renderSitePage`), as the api runs it: what a published page carries.
import { renderSitePage } from '@livesites/design/site';
import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { byteLength } from './hash';
import { scanTags } from './html';
import { bakeryInput } from './testing/build-input';
import { bakerySite } from './testing/fixture-site';

/** The CSS a page links: the site sheet and its own. */
const linkedCss = (files: readonly { path: string; body: string }[], html: string) =>
  [...html.matchAll(/rel="stylesheet" href="\/([^"]+)"/g)]
    .map((m) => files.find((f) => f.path === m[1])?.body ?? '')
    .join('\n');

const input = () => bakeryInput({ render: (site, pageId) => renderSitePage(site, pageId) });

describe('with the real renderer', () => {
  it('builds every page with no blocking problem', async () => {
    const { manifest, problems } = await buildSite(input());
    expect(manifest.routes).toEqual(['/', '/menu', '/visit']);
    expect(problems.filter((p) => p.blocking)).toEqual([]);
  });

  it('keeps the home page under budget, with no inline style and no script', async () => {
    const { files } = await buildSite(input());
    const home = files.find((f) => f.path === 'index.html')!.body;
    const css = linkedCss(files, home);
    expect(byteLength(home) + byteLength(css)).toBeLessThan(60_000);
    for (const f of files.filter((x) => x.path.endsWith('.html'))) {
      const tags = scanTags(f.body);
      expect(
        tags.some((t) => t.attrs.has('style')),
        f.path,
      ).toBe(false);
      // Only a page with a form (a Contact form) carries a script: the one form script.
      expect(
        tags.some(
          (t) => !t.closing && t.name === 'script' && t.attrs.get('type') !== 'application/ld+json',
        ),
        f.path,
      ).toBe(f.body.includes('data-form="visit1"'));
      expect(
        tags.filter((t) => !t.closing && t.name === 'h1'),
        f.path,
      ).toHaveLength(1);
      // Google Fonts are never linked: the fonts are the site's own.
      expect(f.body).not.toContain('fonts.googleapis.com');
    }
    expect(css).toContain('@container');
    // The 404 page marks no navigation link as the current page.
    expect(files.find((f) => f.path === '404.html')!.body).not.toContain('aria-current');
    expect(css).toContain('font-display:swap');
  });

  // Dark Mode for Visitors on a published page (theme-studio.md): the build hoists the root's inline light palette
  // into a class rule marked !important, so the dark rule must outrank it by specificity, not by order. A published
  // Follow System site stayed light in a dark browser while its dark rule read `.ls-site`.
  it('lets the dark palette win over the hoisted light one', async () => {
    const site = bakerySite();
    const dark = { ...site, theme: { ...site.theme, darkMode: 'system' as const } };
    const { files } = await buildSite(
      bakeryInput({ render: (s, pageId) => renderSitePage(s, pageId) }, dark),
    );
    const home = files.find((f) => f.path === 'index.html')!.body;
    const css = linkedCss(files, home);
    const rootClass = /<div class="(ls-i[0-9a-f]+) ls-site"/.exec(home)?.[1];
    expect(rootClass).toBeTruthy();
    // The hoisted light palette: one class, !important.
    expect(css).toMatch(new RegExp(`\\.${rootClass}\\{--ls-background:#[0-9a-f]+ !important`));
    // The dark palette: under the media query, on `html .ls-site` (one class and one type, so it outranks one class).
    expect(css).toMatch(
      /@media \(prefers-color-scheme: ?dark\)\{html \.ls-site\{--ls-background:#[0-9a-f]+!important/,
    );
  });
});
