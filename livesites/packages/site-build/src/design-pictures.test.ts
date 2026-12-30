// A Design background on a published page (blueprint site-build.md "CSS"; site-model.md "Rendering"): each design's
// picture is a file of its own the sheet names, cached once for every page, and the page holds nothing inline.
import { renderSitePage, type Site, type SiteDesign } from '@livesites/design/site';
import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { bakeryInput } from './testing/build-input';
import { bakerySite } from './testing/fixture-site';

/** The bakery with its first sections wearing designs. */
function designed(designs: readonly SiteDesign[], dark: Site['theme']['darkMode'] = 'off'): Site {
  const site = bakerySite();
  site.theme = { ...site.theme, darkMode: dark };
  designs.forEach((design, i) => {
    const s = site.sections.filter((x) => x.pageId === 'home')[i]!;
    s.root = { ...s.root, props: { ...s.root.props, background: { kind: 'design', design } } };
  });
  return site;
}

// The site model's own renderer, as the api runs it.
const input = (site: Site) =>
  bakeryInput({ render: (s, pageId) => renderSitePage(s, pageId) }, site);

describe('Design background pictures', () => {
  it('moves each picture into a file the sheet names, and leaves nothing inline', async () => {
    const { files } = await buildSite(input(designed(['aurora', 'waves'], 'system')));
    const pictures = files.filter((f) => /^_assets\/design\.[0-9a-f]+\.svg$/.test(f.path));
    // Two designs, each wide and a phone's, light and dark.
    expect(pictures).toHaveLength(8);
    for (const p of pictures) {
      expect(p.contentType).toBe('image/svg+xml');
      expect(p.cache).toBe('immutable');
      expect(p.body.startsWith("<svg xmlns='http://www.w3.org/2000/svg'")).toBe(true);
      expect(p.body).not.toMatch(/<script|<style/);
    }
    const css = files
      .filter((f) => f.path.endsWith('.css'))
      .map((f) => f.body)
      .join('\n');
    expect(css).not.toMatch(/--ls-dz-[a-z0-9]+:url\("data:/);
    for (const p of pictures) expect(css).toContain(`url("${p.path.slice('_assets/'.length)}")`);
    const home = files.find((f) => f.path === 'index.html')!.body;
    expect(home).not.toMatch(/ style=|data:image\/svg/);
  });

  it('writes one file for a picture every page shares', async () => {
    const site = designed(['soft-mesh']);
    const about = site.sections.find((s) => s.pageId !== 'home' && s.root.type === 'section');
    if (about)
      about.root = {
        ...about.root,
        props: { ...about.root.props, background: { kind: 'design', design: 'soft-mesh' } },
      };
    const { files } = await buildSite(input(site));
    expect(files.filter((f) => f.path.startsWith('_assets/design.'))).toHaveLength(2);
  });
});
