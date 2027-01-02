import { EXAMPLE_SITE_NAMES } from '@livesites/api-schema/publish';
import { checkRoutes, palettePasses, parseSite, siteContrast } from '@livesites/design/site';
import { describe, expect, it } from 'vitest';
import { EXAMPLE_SITE_DOCS } from './index';
import { buildExampleSite, packExampleSite } from './pack';

// What an example site must be (docs/specs/019-marketing/marketing-site.md "Example sites").
describe.each(EXAMPLE_SITE_NAMES)('%s', (name) => {
  const { site, pictures } = EXAMPLE_SITE_DOCS[name];

  it('is a site the editor could open, unchanged', () => {
    expect(parseSite(structuredClone(site), site.theme)).toEqual(site);
    expect([...checkRoutes(site.pages)]).toEqual([]);
  });

  it('publishes with no problem and no speed fix to make', async () => {
    const { problems, manifest } = await buildExampleSite(name);
    expect(problems).toEqual([]);
    expect(manifest.skipped).toEqual([]);
    expect(manifest.pages.flatMap((p) => p.fixes)).toEqual([]);
  });

  it('builds the same bytes every time', async () => {
    expect(await packExampleSite(name)).toBe(await packExampleSite(name));
  });

  it('says it is an example, with a way to start your own, on every page', async () => {
    const { packed } = await buildExampleSite(name);
    for (const page of site.pages) {
      const html =
        packed.files[page.route === '/' ? 'index.html' : `${page.route.slice(1)}/index.html`]!.body;
      expect(html, page.route).toContain('An example site made with livesites');
      expect(html, page.route).toContain('https://www.livesites.app/new?via=Example.StartYourOwn');
    }
  });

  it('reads clearly: its palette and everything drawn on it pass the contrast check', () => {
    expect(palettePasses(site.theme.palette)).toBe(true);
    expect(siteContrast(site)).toEqual([]);
  });

  it('draws pictures with attributes alone, each used', () => {
    const used = JSON.stringify(site);
    for (const [id, { svg }] of Object.entries(pictures)) {
      expect(used, id).toContain(`"/pictures/${id}"`);
      // The published policy runs no inline style, in a picture either, and nothing is fetched from elsewhere.
      expect(svg, id).not.toMatch(/ style=|<style|<script|href="(?!#)|NaN|undefined/);
    }
  });
});
