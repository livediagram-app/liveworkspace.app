// The page transition (docs/specs/030-site/theme-studio.md "Page Transitions"): in the site sheet every page links, so
// the page left and the page arrived at agree; none for None; no script; the home page still under its budget.
import { renderSitePage, type Site } from '@livesites/design/site';
import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { bakeryInput } from './testing/build-input';
import { bakerySite } from './testing/fixture-site';

const build = (site: Site) =>
  buildSite(bakeryInput({ render: (s, pageId) => renderSitePage(s, pageId) }, site));

const withTransition = (patch: Partial<Site['theme']>): Site => {
  const site = bakerySite();
  return { ...site, theme: { ...site.theme, ...patch } };
};

describe('the page transition in a build', () => {
  it('is in the site sheet only, under no reduced motion, with no script', async () => {
    const { files } = await build(withTransition({ transition: 'fade-through' }));
    const site = files.find((f) => /^_assets\/site\.[0-9a-f]+\.css$/.test(f.path))!.body;
    expect(site).toContain(
      '@media (prefers-reduced-motion: no-preference){@view-transition{navigation:auto}}',
    );
    expect(site).toContain('::view-transition-new(root){animation:ls-vt-in');
    const pageSheets = files.filter((f) => f.path.startsWith('_assets/page.'));
    for (const f of pageSheets) expect(f.body).not.toContain('view-transition');
    const home = files.find((f) => f.path === 'index.html')!.body;
    expect(home).not.toContain('view-transition');
    expect(files.some((f) => f.path.startsWith('_assets/motion.'))).toBe(false);
  });

  it('keeps the header over the page, so its open menu is never under it', async () => {
    const { files } = await build(withTransition({ transition: 'fade' }));
    const site = files.find((f) => /^_assets\/site\.[0-9a-f]+\.css$/.test(f.path))!.body;
    // The name alone makes a layer with no place in the order, and the sections after it are drawn on top.
    expect(site).toMatch(/header\.ls-sec\{view-transition-name:ls-header;z-index:20\}/);
  });

  it('writes nothing for a site with no transition, as before', async () => {
    const { files } = await build(withTransition({ transition: undefined }));
    for (const f of files.filter((f) => f.path.endsWith('.css')))
      expect(f.body).not.toContain('view-transition');
  });
});
