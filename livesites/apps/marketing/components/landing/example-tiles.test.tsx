// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { EXAMPLE_SITE_NAMES, type ExampleSiteName } from '@livesites/api-schema/publish';
import { EXAMPLE_SITE_DOCS } from '@livesites/example-sites';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EXAMPLE_SITES, type ExampleSite } from '../site-mock/sites';
import { ExampleSites } from './ExampleSites';

// The landing page's example tiles (docs/specs/019-marketing/marketing-site.md "Example sites"): each opens a real
// site, which says what its tile says. The host's own test (apps/host/src/examples.test.ts) asks for every page of it.

const nameOf = (site: ExampleSite) =>
  site.address.replace('livesites.app/live/', '') as ExampleSiteName;
const docOf = (site: ExampleSite) => EXAMPLE_SITE_DOCS[nameOf(site)].site;

it('shows each example site once', () => {
  expect(EXAMPLE_SITES.map(nameOf)).toEqual([...EXAMPLE_SITE_NAMES]);
});

describe.each(EXAMPLE_SITES.map((s) => [s.name, s] as const))('the tile of %s', (_name, site) => {
  it('is one plain link to the site, named by it, on its address', () => {
    render(<ExampleSites />);
    const tile = screen.getByRole('heading', { name: site.name }).closest('li')!;
    const links = within(tile).getAllByRole('link');
    expect(links).toHaveLength(1);
    const link = links[0]!;
    expect(link.getAttribute('href')).toBe(`/live/${nameOf(site)}/`);
    expect(link.getAttribute('target')).toBeNull();
    expect(link.textContent).toBe(site.address);
    expect(link.getAttribute('aria-label')).toBe(
      `Open ${site.name}, an example site at ${site.address}`,
    );
    // The link covers the tile, which wears its focus ring and hover.
    expect(link.className).toContain('after:inset-0');
    expect(tile.className).toMatch(/has-\[a:focus-visible\]:outline-2/);
    expect(tile.className).toContain('hover:border-brand-300');
  });

  it('lists pages the site has', () => {
    const routes = docOf(site).pages.map((p) => p.route);
    for (const { route } of site.routes) {
      const real = route.endsWith('/*')
        ? routes.filter((r) => r.startsWith(route.slice(0, -1)))
        : routes.filter((r) => r === route);
      expect(real, route).not.toEqual([]);
    }
  });

  it('draws the words and colours the site has', () => {
    const doc = docOf(site);
    const words = JSON.stringify(
      doc.sections.filter((s) => ['p-home', '@header'].includes(s.pageId)),
    );
    const said = [
      site.name,
      site.cta,
      site.eyebrow,
      site.heading,
      site.body,
      site.primary,
      site.secondary,
      site.listTitle,
      site.listAside,
      site.band.title,
      site.band.body,
      site.band.button,
      ...site.cards.flatMap((c) => [c.tag, c.title, c.meta, ...(c.aside ? [c.aside] : [])]),
    ];
    for (const s of said) expect(words).toContain(JSON.stringify(s).slice(1, -1));
    expect(doc.pages.filter((p) => p.nav !== false).map((p) => p.title)).toEqual(site.nav);
    const { background, surface, text, muted, accent } = doc.theme.palette;
    expect([background, surface, text, muted, accent]).toEqual(
      [site.theme.bg, site.theme.surface, site.theme.ink, site.theme.muted, site.theme.accent].map(
        (c) => c.toLowerCase(),
      ),
    );
    for (const c of [site.theme.band, site.theme.bandInk]) expect(words).toContain(c.toLowerCase());
  });
});

it('draws no example address on the marketing pages that has no site', () => {
  const root = path.resolve(import.meta.dirname, '../..');
  const files = ['app', 'components', 'lib'].flatMap((dir) =>
    readdirSync(path.join(root, dir), { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f))
      .map((f) => path.join(root, dir, f)),
  );
  const found = files.flatMap((f) =>
    [...readFileSync(f, 'utf8').matchAll(/livesites\.app(?:\/live\/| › live › )([a-z0-9-]+)/g)].map(
      (m) => m[1]!,
    ),
  );
  expect(found.length).toBeGreaterThan(3);
  // "livesites.app/live/name" is how the pricing card spells the pattern itself.
  expect(
    found.filter((n) => n !== 'name' && !(EXAMPLE_SITE_NAMES as readonly string[]).includes(n)),
  ).toEqual([]);
});
