import { describe, expect, it } from 'vitest';
import { blankSite } from '@livesite/templates/site';
import {
  DEFAULT_SITE_SCOPE,
  foreignObjectSvg,
  siteExportOutcome,
  sitePageLabel,
  sitePageParts,
  sitePageZipName,
} from './site-export';

// A site tab's Export (docs/specs/020-import-export/site-export.md): the site's pages, drawn by its own renderer.
describe('site export', () => {
  it('starts a PDF on every page and a PNG on one', () => {
    expect(DEFAULT_SITE_SCOPE).toEqual({ pdf: 'all', png: 'one' });
  });

  it('names a page by its title, else its route, and numbers the zip in page order', () => {
    expect(sitePageLabel({ title: 'Menu', route: '/menu' })).toBe('Menu');
    expect(sitePageLabel({ title: '  ', route: '/menu' })).toBe('/menu');
    expect(sitePageZipName({ title: 'Our Menu', route: '/menu' }, 1)).toBe('02 Our Menu.png');
  });

  it('says what the download will be', () => {
    expect(siteExportOutcome('all', 'pdf', 4)).toBe('4 pages, one PDF.');
    expect(siteExportOutcome('all', 'pdf', 1)).toBe('The page, as a PDF.');
    expect(siteExportOutcome('all', 'png', 3)).toBe('A .zip of 3 PNG files, one per page.');
    expect(siteExportOutcome('one', 'png', 3)).toBe('One PNG.');
    expect(siteExportOutcome('one', 'pdf', 3)).toBe('A one-page PDF.');
  });

  it("draws a page with the frames' renderer: the site's root, its header and footer, and its rules", () => {
    const site = blankSite('Bakery');
    const { html, css } = sitePageParts(site, site.pages[0]!.id, {}, 'light');
    expect(html.startsWith('<div class="ls-site')).toBe(true);
    expect(html).toContain('<header');
    expect(html).toContain('<footer');
    expect(html.endsWith('</div>')).toBe(true);
    expect(css).toContain('.ls-site{container:');
  });

  it('wraps the page in an SVG of its size', () => {
    const svg = foreignObjectSvg('<div xmlns="http://www.w3.org/1999/xhtml"></div>', 390, 1200);
    expect(svg).toContain('width="390" height="1200" viewBox="0 0 390 1200"');
    expect(svg).toContain('<foreignObject x="0" y="0" width="390" height="1200">');
  });
});
