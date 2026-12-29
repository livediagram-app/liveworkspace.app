// The motion script (docs/specs/030-site/animation.md "The script"): written once and linked, deferred, only from the
// pages with an animated node, counted in their weight, and never needed to see a page.
import { ANIM_JS, renderSitePage, type Site } from '@livesites/design/site';
import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { byteLength } from './hash';
import { bakeryInput } from './testing/build-input';
import { bakerySite } from './testing/fixture-site';

/** The bakery with its home page's hero fading up. */
function animated(): Site {
  const site = bakerySite();
  const home = site.sections.filter((s) => s.pageId === 'home');
  const hero = home[0]!;
  hero.root = { ...hero.root, props: { ...hero.root.props, anim: { effect: 'fade-up' } } };
  return site;
}

const build = (site: Site) =>
  buildSite(bakeryInput({ render: (s, pageId) => renderSitePage(s, pageId) }, site));

const SCRIPT = /<script src="\/(_assets\/motion\.[0-9a-f]+\.js)" defer><\/script>/;

describe('the motion script', () => {
  it('is linked only from a page with an animated node, and counted in its weight', async () => {
    const { files, manifest } = await build(animated());
    const home = files.find((f) => f.path === 'index.html')!.body;
    const path = SCRIPT.exec(home)?.[1];
    expect(path).toBeTruthy();
    expect(files.find((f) => f.path === path)?.body).toBe(ANIM_JS);
    expect(files.find((f) => f.path === 'menu/index.html')!.body).not.toMatch(SCRIPT);
    const weight = manifest.pages.find((w) => w.route === '/')!;
    expect(weight.jsBytes).toBeGreaterThanOrEqual(byteLength(ANIM_JS));
    expect(byteLength(ANIM_JS)).toBeLessThan(1000);
  });

  it('is not written for a site where nothing animates', async () => {
    const { files } = await build(bakerySite());
    expect(files.some((f) => f.path.startsWith('_assets/motion.'))).toBe(false);
  });

  it('leaves every node shown without it: nothing waits until the root is marked ready', async () => {
    const { files } = await build(animated());
    const home = files.find((f) => f.path === 'index.html')!.body;
    expect(home).toContain('data-anim="fade-up"');
    expect(home).not.toContain('ls-anim-ready');
    const css = files.filter((f) => f.path.endsWith('.css')).map((f) => f.body);
    const hiding = css.join('\n').match(/[^{}]*\{opacity:0\}/g) ?? [];
    for (const rule of hiding.filter((r) => r.includes('data-anim')))
      for (const sel of rule.replace(/\{opacity:0\}$/, '').split(','))
        expect(sel).toContain('.ls-anim-ready');
  });
});
