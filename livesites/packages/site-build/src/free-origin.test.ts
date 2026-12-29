// A build on a free address's origin (docs/specs/040-publishing/publishing.md "SEO and social"): the origin carries
// the `/live/<name>` path, and every absolute address the build makes keeps it, at the paths the host serves.
import { describe, expect, it } from 'vitest';
import { canonicalOf } from './build';
import { robotsTxt, sitemapXml } from './seo';

const ORIGIN = 'https://www.livesites.app/live/harbour';

describe('a free address as the origin', () => {
  it('names the home page with its slash and every other page without', () => {
    expect(canonicalOf(ORIGIN, '/')).toBe('https://www.livesites.app/live/harbour/');
    expect(canonicalOf(ORIGIN, '/menu')).toBe('https://www.livesites.app/live/harbour/menu');
  });

  it('lists the same addresses in the sitemap, which robots.txt names', () => {
    const xml = sitemapXml(ORIGIN, ['/', '/menu'], '2026-12-29T10:00:00Z');
    expect(xml).toContain('<loc>https://www.livesites.app/live/harbour/</loc>');
    expect(xml).toContain('<loc>https://www.livesites.app/live/harbour/menu</loc>');
    expect(robotsTxt(ORIGIN)).toContain(
      'Sitemap: https://www.livesites.app/live/harbour/sitemap.xml',
    );
  });
});
