import { describe, expect, it } from 'vitest';
import { newSiteContent } from './new-site-content';

// Start Blank (docs/specs/007-editor/new-site-route.md "Start Blank"): whoever asked for a blank opens on the Blank
// Site, never on Start a Site's templates; every other new site opens with no site, so Start a Site offers them.
describe('new site content', () => {
  it('puts the Blank Site on the first tab of a Start Blank', async () => {
    const { tabs, tab } = await newSiteContent({
      templateKind: 'blank',
      themeId: 'brand',
      tabId: 't1',
      blankSite: { name: 'Untitled site' },
    });
    expect(tab.id).toBe('t1');
    expect(tab.name).toBe('Untitled site');
    expect(tab.site?.settings.name).toBe('Untitled Site');
    expect(tab.site?.pages.map((p) => p.route)).toEqual(['/']);
    expect(tabs?.[0]).toBe(tab);
  });

  it("builds no wireframe tab beside a site: a fork kind's site takes the site alone", async () => {
    const { tabs, tab } = await newSiteContent({
      templateKind: 'wireframe-website',
      themeId: 'brand',
      tabId: 't1',
      siteTemplateId: 'saas',
    });
    expect(tabs).toEqual([tab]);
    expect(tab.name).toBe('Shiftwell');
    expect(tab.site?.settings.template).toBe('saas');
    expect(tab.elements).toEqual([]);
  });

  it('names the Blank Site after a named design', async () => {
    const { tab } = await newSiteContent({
      templateKind: null,
      themeId: 'brand',
      tabId: 't1',
      blankSite: { name: 'Corner Bakery' },
    });
    expect(tab.site?.settings.name).toBe('Corner Bakery');
    expect(tab.name).toBe('Corner Bakery');
  });

  // `?template=<site id>` (new-site-route.md): the site template's whole site, so Start a Site never shows.
  it('puts a site template’s site on the first tab', async () => {
    const { tab } = await newSiteContent({
      templateKind: null,
      themeId: 'brand',
      tabId: 't1',
      siteTemplateId: 'event',
    });
    expect(tab.id).toBe('t1');
    // Named after the site, as the kits' template door names its tab, never "Tab 1".
    expect(tab.name).toBe('Offcut 2027');
    expect(tab.site?.settings).toMatchObject({ name: 'Offcut 2027', template: 'event' });
    expect(tab.site?.pages.length).toBeGreaterThan(1);
  });

  it('makes no site for a site that opens on Start a Site', async () => {
    const { tab } = await newSiteContent({
      templateKind: null,
      themeId: 'brand',
      tabId: 't1',
    });
    expect(tab.site).toBeUndefined();
  });

  // Start a Site's Cancel leaves the tab's wireframe pages: livesites never makes a page-less board.
  it('opens a site with no template on a wireframe page for Start a Site to leave', async () => {
    const { tabs, tab } = await newSiteContent({
      templateKind: null,
      themeId: 'brand',
      tabId: 't1',
    });
    expect(tabs).toBeNull();
    expect(tab).toMatchObject({ id: 't1', name: 'Tab 1', opensIn: 'pages', elements: [] });
    expect(tab.templateChosen).toBe(true);
  });
});
