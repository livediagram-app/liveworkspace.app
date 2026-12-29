// A Concept Graphic published (docs/specs/030-site/section-library.md "Concept graphics"): drawn inline, so its words
// take the site's own fonts, with no style attribute or element, and a home holding the three heaviest graphics, light
// and dark, still under the home page's 60 KB budget.
import {
  CONCEPT_GRAPHICS,
  renderSitePage,
  setConceptDrawer,
  type Site,
} from '@livesites/design/site';
import { drawConcept } from '@livesites/design/concept-draw';
import { afterAll, describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { byteLength } from './hash';
import { scanTags } from './html';
import { bakeryInput } from './testing/build-input';
import { bakerySite } from './testing/fixture-site';

afterAll(() => setConceptDrawer(null));

const linkedCss = (files: readonly { path: string; body: string }[], html: string) =>
  [...html.matchAll(/rel="stylesheet" href="\/([^"]+)"/g)]
    .map((m) => files.find((f) => f.path === m[1])?.body ?? '')
    .join('\n');

const HEAVIEST = ['concept.hub', 'concept.timeline', 'concept.layer-stack'];

/** The bakery with the heaviest graphics on its home page, its theme drawing a dark palette for visitors. */
function withGraphics(): Site {
  const site = bakerySite();
  const home = site.pages.find((p) => p.route === '/')!.id;
  const graphics = CONCEPT_GRAPHICS.filter((g) => HEAVIEST.includes(g.id)).map((g, i) => ({
    id: `gx${i}`,
    pageId: home,
    kind: 'concept' as const,
    variant: g.id,
    concept: {
      ...g.sample,
      rows: [{ label: 'The longest label a tier might hold here' }, ...g.sample.rows],
    },
    root: { id: `gr${i}`, type: 'section' as const, props: {}, children: [] },
  }));
  return {
    ...site,
    theme: { ...site.theme, darkMode: 'system' },
    sections: [...site.sections, ...graphics],
  };
}

describe('a published Concept Graphic', () => {
  it('is drawn inline in the site’s fonts, and a home with three graphics stays under its budget', async () => {
    setConceptDrawer(drawConcept);
    const { files, problems } = await buildSite(
      bakeryInput({ render: (site, pageId) => renderSitePage(site, pageId) }, withGraphics()),
    );
    expect(problems.filter((p) => p.blocking)).toEqual([]);
    const home = files.find((f) => f.path === 'index.html')!.body;
    const css = linkedCss(files, home);
    expect(byteLength(home) + byteLength(css)).toBeLessThan(60_000);
    // Four drawings a graphic (light and dark, wide and phone), one of them read.
    expect(home.match(/<svg class="ls-gx-/g)).toHaveLength(HEAVIEST.length * 4);
    expect(home.match(/<svg class="ls-gx-l ls-gx-w" role="img"/g)).toHaveLength(HEAVIEST.length);
    expect(home).not.toMatch(/data:image\/svg|<style/);
    const tags = scanTags(home);
    expect(tags.some((t) => t.attrs.has('style'))).toBe(false);
    expect(css).toContain('.ls-gx text{font-family:var(--ls-body-font)}');
  });
});
