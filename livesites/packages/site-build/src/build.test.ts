import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { scanTags } from './html';
import { bakeryInput } from './testing/build-input';
import { bakerySite } from './testing/fixture-site';

const fileOf = (files: { path: string; body: string }[], path: string) => {
  const f = files.find((x) => x.path === path);
  if (!f) throw new Error(`no ${path}`);
  return f.body;
};

describe('buildSite', () => {
  it('writes one page per route, the 404 page, the stylesheet and the search files', async () => {
    const { files, manifest, problems } = await buildSite(bakeryInput());
    const paths = files.map((f) => f.path);
    expect(paths).toContain('index.html');
    expect(paths).toContain('menu/index.html');
    expect(paths).toContain('visit/index.html');
    expect(paths).toContain('404.html');
    expect(paths).toContain('sitemap.xml');
    expect(paths).toContain('robots.txt');
    expect(paths).toContain('favicon.svg');
    expect(paths.filter((p) => /^_assets\/site\.[0-9a-f]{10}\.css$/.test(p))).toHaveLength(1);
    // The one script is the form script, for the Visit page's Contact form (hosting.md "Contact answers").
    expect(paths.filter((p) => p.endsWith('.js')).every((p) => /^_assets\/form\./.test(p))).toBe(
      true,
    );
    // The collection route waits for connected content.
    expect(manifest.skipped).toEqual(['/journal/[slug]']);
    expect(manifest.routes).toEqual(['/', '/menu', '/visit']);
    expect(problems.filter((p) => p.blocking)).toEqual([]);
  });

  it('puts the sections in landmarks with one h1 and a skip link', async () => {
    const { files } = await buildSite(bakeryInput());
    const home = fileOf(files, 'index.html');
    expect(home).toMatch(/^<!doctype html>\n<html lang="en-GB">/);
    expect(home).toContain('<a class="ls-skip" href="#main">Skip to Content</a>');
    const tags = scanTags(home);
    const open = (name: string) => tags.filter((t) => !t.closing && t.name === name).length;
    expect(open('header')).toBe(1);
    expect(open('main')).toBe(1);
    expect(open('footer')).toBe(1);
    expect(open('h1')).toBe(1);
    // The header comes before main, the footer after it.
    expect(home.indexOf('<header')).toBeLessThan(home.indexOf('<main'));
    expect(home.indexOf('</main>')).toBeLessThan(home.indexOf('<footer'));
    // A page whose sections have no h1 gets the page title as a hidden one.
    const visit = fileOf(files, 'visit/index.html');
    expect(visit).toContain('<h1 class="ls-hidden">Visit</h1>');
  });

  it('serves pictures from the site, sized, the hero first and the rest lazy', async () => {
    const { files } = await buildSite(bakeryInput());
    const home = fileOf(files, 'index.html');
    const imgs = scanTags(home).filter((t) => t.name === 'img');
    expect(imgs).toHaveLength(4);
    const [hero, ...rest] = imgs;
    expect(hero!.attrs.get('src')).toBe(`/_media/${'a'.repeat(64)}/1080`);
    expect(hero!.attrs.get('srcset')).toContain('/1920 1920w');
    expect(hero!.attrs.get('width')).toBe('2400');
    expect(hero!.attrs.get('height')).toBe('1600');
    expect(hero!.attrs.get('loading')).toBe('eager');
    expect(hero!.attrs.get('fetchpriority')).toBe('high');
    expect(hero!.attrs.get('alt')).toBe('A scored sourdough loaf');
    // Half of a 1120 px row at Desktop, the whole width on a phone.
    expect(hero!.attrs.get('sizes')).toBe(
      '(max-width: 639px) 100vw, (max-width: 1023px) 50vw, min(50vw, 560px)',
    );
    for (const img of rest) {
      expect(img.attrs.get('loading')).toBe('lazy');
      expect(img.attrs.get('decoding')).toBe('async');
      expect(img.attrs.has('fetchpriority')).toBe(false);
      // A 900 px picture is never offered wider than itself.
      expect(img.attrs.get('srcset')).toBe(
        `/_media/${'b'.repeat(64)}/480 480w, /_media/${'b'.repeat(64)}/768 768w`,
      );
    }
    expect(home).toMatch(
      /<link rel="preload" as="image" href="\/_media\/a+\/1080" imagesrcset="[^"]+" imagesizes="[^"]+" fetchpriority="high">/,
    );
  });

  it('writes the head: canonical, social cards, favicon, fonts and the stylesheet', async () => {
    const { files } = await buildSite(bakeryInput());
    const menu = fileOf(files, 'menu/index.html');
    expect(menu).toContain('<title>Menu | Harbour &amp; Hearth</title>');
    // The home page goes by the site's name.
    expect(fileOf(files, 'index.html')).toContain('<title>Harbour &amp; Hearth</title>');
    expect(menu).toContain('<meta name="description" content="Today’s bake.">');
    expect(menu).toContain(
      '<link rel="canonical" href="https://harbour-and-hearth.livesites.app/menu">',
    );
    expect(menu).toContain(
      '<meta property="og:url" content="https://harbour-and-hearth.livesites.app/menu">',
    );
    expect(menu).toContain('<meta property="og:locale" content="en_GB">');
    expect(menu).toContain(
      `<meta property="og:image" content="https://harbour-and-hearth.livesites.app/_media/${'a'.repeat(64)}/1440">`,
    );
    expect(menu).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(menu).toContain('<link rel="icon" href="/favicon.svg" type="image/svg+xml">');
    expect(menu).toContain(
      `<link rel="preload" as="font" type="font/woff2" href="/_fonts/${'c'.repeat(64)}.woff2" crossorigin>`,
    );
    expect(menu).toMatch(/<link rel="stylesheet" href="\/_assets\/site\.[0-9a-f]{10}\.css">/);
    expect(menu).toContain('"@type":"WebSite"');
    const home = fileOf(files, 'index.html');
    expect(home).toContain('"@type":"Organization"');
  });

  it('leaves no inline style on any page: the theme moves into the stylesheet', async () => {
    const { files } = await buildSite(bakeryInput());
    const css = files
      .filter((f) => f.path.endsWith('.css'))
      .map((f) => f.body)
      .join('\n');
    for (const f of files.filter((x) => x.path.endsWith('.html'))) {
      expect(scanTags(f.body).some((t) => t.attrs.has('style'))).toBe(false);
    }
    expect(css).toMatch(/\.ls-i[0-9a-f]{6}\{--ls-background:#f6efe4 !important/);
    expect(css).toContain(
      "@font-face{font-family:'Fraunces';font-style:normal;font-weight:400;font-display:swap;",
    );
    // Each rule once, though every page carries the shared ones.
    expect(css.split('.ls-site{container-type:inline-size').length).toBe(2);
    expect(css).not.toContain('/* sections */');
  });

  it('shows the badge on a free address, with no Report link, and leaves it off when asked', async () => {
    const on = await buildSite(bakeryInput());
    expect(fileOf(on.files, 'index.html')).toContain(
      '<b class="ls-bw-w"><span>live</span>sites</b></a></p>',
    );
    expect(fileOf(on.files, 'index.html')).not.toContain('.well-known/report');
    // The logo is a file of the build, so the page names it and carries no drawing of its own.
    expect(fileOf(on.files, 'index.html')).toContain('<span class="ls-bw-m"></span>');
    expect(fileOf(on.files, '_assets/built-with.svg')).toMatch(
      /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/,
    );
    expect(fileOf(on.files, '_assets/built-with.svg')).not.toContain('style=');
    const off = await buildSite(bakeryInput({ badge: false, free: false }));
    expect(fileOf(off.files, 'index.html')).not.toContain('ls-badge');
    expect(off.files.some((f) => f.path === '_assets/built-with.svg')).toBe(false);
  });

  it('writes the sitemap and robots for the primary address', async () => {
    const site = bakerySite();
    site.pages[2]!.seo = { noIndex: true };
    const { files } = await buildSite(bakeryInput({}, site));
    const sitemap = fileOf(files, 'sitemap.xml');
    expect(sitemap).toContain(
      '<loc>https://harbour-and-hearth.livesites.app/</loc><lastmod>2026-12-20</lastmod>',
    );
    expect(sitemap).toContain('<loc>https://harbour-and-hearth.livesites.app/menu</loc>');
    expect(sitemap).not.toContain('/visit');
    expect(fileOf(files, 'visit/index.html')).toContain('<meta name="robots" content="noindex">');
    expect(fileOf(files, 'robots.txt')).toBe(
      'User-agent: *\nAllow: /\n\nSitemap: https://harbour-and-hearth.livesites.app/sitemap.xml\n',
    );
  });

  it('makes a 404 page in the site’s own header and footer', async () => {
    const { files } = await buildSite(bakeryInput());
    const page = fileOf(files, '404.html');
    expect(page).toContain('Page not found');
    expect(page).toContain('<meta name="robots" content="noindex">');
    expect(page).toContain('aria-label="Main"');
    expect(page).not.toContain('Slow bread for quick mornings.');
    expect(scanTags(page).filter((t) => !t.closing && t.name === 'h1')).toHaveLength(1);
  });

  it('measures each page and estimates its vitals', async () => {
    const { manifest } = await buildSite(bakeryInput());
    const home = manifest.pages.find((p) => p.route === '/')!;
    expect(home.imageCount).toBe(4);
    expect(home.lcp).toEqual({ kind: 'image', nodeId: 'heroimg' });
    expect(home.vitals.estimated).toBe(true);
    expect(home.vitals.ratings.cls).toBe('good');
    expect(home.vitals.ratings.inp).toBe('good');
    expect(manifest.imageBytesOriginal).toBe(2_220_000);
    expect(manifest.imageBytesServed).toBeLessThan(manifest.imageBytesOriginal);
    const menu = manifest.pages.find((p) => p.route === '/menu')!;
    expect(menu.lcp.kind).toBe('text');
  });
});
