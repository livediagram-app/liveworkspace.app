// The build over the site model's own renderer (`renderSitePage`), as the api runs it: what a published page carries.
import { renderSitePage } from '@livesites/design/site';
import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { byteLength } from './hash';
import { scanTags } from './html';
import { bakeryInput } from './testing/build-input';
import { CARD_SRC, bakerySite } from './testing/fixture-site';
import { pictureAddresses } from './pictures';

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

  it('marks only the page with a form for the person check, with the site key in its script', async () => {
    const { files } = await buildSite({
      ...input(),
      challenge: { siteKey: '1x00000000000000000000AA' },
    });
    const pages = files.filter((f) => f.path.endsWith('.html'));
    expect(pages.filter((f) => f.challenge).map((f) => f.path)).toEqual(['visit/index.html']);
    expect(JSON.parse(files.find((f) => f.path === '_host/challenge.json')!.body)).toEqual({
      siteKey: '1x00000000000000000000AA',
    });
    const script = files.find((f) => f.path.startsWith('_assets/form.'))!.body;
    expect(script).toContain('const K="1x00000000000000000000AA",S="site-1"');
    expect(script).toContain("appearance:'interaction-only'");
    // With no key nothing is marked and the script renders no widget.
    const off = await buildSite(input());
    expect(off.files.some((f) => f.challenge || f.path === '_host/challenge.json')).toBe(false);
    expect(off.files.find((f) => f.path.startsWith('_assets/form.'))!.body).toContain(
      'const K="",S=""',
    );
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

  // section-library.md "A header's logo sits left of its name".
  it("serves a header's logo left of the name, eager, and asks for no words for it", async () => {
    const site = bakerySite();
    const hdr = site.sections.find((s) => s.id === 'hdr')!;
    hdr.root.children!.unshift({
      id: 'brand',
      type: 'link',
      name: 'Brand',
      props: {
        text: 'Harbour & Hearth',
        variant: 'ghost',
        link: { kind: 'url', url: '/' },
        src: CARD_SRC,
      },
    });
    expect(pictureAddresses(site)).toContain(CARD_SRC);
    const { files, problems } = await buildSite(
      bakeryInput({ render: (s, pageId) => renderSitePage(s, pageId) }, site),
    );
    const menu = files.find((f) => f.path === 'menu/index.html')!.body;
    const logo = scanTags(menu).find(
      (t) => t.name === 'img' && t.attrs.get('class') === 'ls-logo',
    )!;
    expect(logo.attrs.get('src')).toMatch(/^\/_media\/b{64}\/\d+$/);
    expect(logo.attrs.get('loading')).toBe('eager');
    expect(logo.attrs.get('alt')).toBe('');
    expect(menu).toMatch(
      /class="ls-link ls-plain ls-has-logo[^"]*"[^>]*href="\/"><img [^>]*class="ls-logo"[^>]*>Harbour &amp; Hearth<\/a>/,
    );
    expect(problems.filter((p) => p.code === 'alt_missing')).toEqual([]);
  });
});
