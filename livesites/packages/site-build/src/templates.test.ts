// Every site template, built with the real renderer (docs/specs/040-publishing/publishing.md "Budgets"): no blocking
// problem, and the home page's HTML with the CSS it links under the 60 KB budget before pictures. Every start Start a
// Site offers publishes as made, with no route problem (docs/specs/030-site/section-library.md "Content").
import {
  checkRoutes,
  renderSitePage,
  SITE_FOOTER,
  SITE_HEADER,
  type Site,
} from '@livesites/design/site';
import {
  buildSiteFromTemplate,
  chromeContent,
  buildSection,
  makeStartSite,
  SITE_TEMPLATES,
  swapSectionLayout,
  variantsOf,
} from '@livesites/templates/site';
import { siteFromDescription } from '@livesites/templates/site/describe';
import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { byteLength } from './hash';
import { bakeryInput } from './testing/build-input';

const BUDGET = 60 * 1000;

describe('the site templates, published', () => {
  for (const template of SITE_TEMPLATES) {
    it(`builds ${template.id} with no problem at all and the home page under budget`, async () => {
      const site = buildSiteFromTemplate(template);
      const { files, problems } = await buildSite(
        bakeryInput({ render: (s, pageId) => renderSitePage(s, pageId) }, site),
      );
      // docs/specs/030-site/site-templates.md "Quality bar": not a warning either (a missing alt, a broken link).
      expect(problems).toEqual([]);
      for (const page of files.filter((f) => f.path === 'index.html')) {
        const css = [...page.body.matchAll(/rel="stylesheet" href="\/([^"]+)"/g)].map(
          (m) => files.find((f) => f.path === m[1])?.body ?? '',
        );
        const weight = byteLength(page.body) + css.reduce((n, c) => n + byteLength(c), 0);
        expect(weight, `${template.id} ${page.path}`).toBeLessThan(BUDGET);
      }
    });
  }
});

async function blockingOf(site: Site) {
  const { problems } = await buildSite(
    bakeryInput({ render: (s, pageId) => renderSitePage(s, pageId) }, site),
  );
  return problems.filter((p) => p.blocking);
}

describe('every start, published as made', () => {
  const starts: [string, () => Site][] = [
    ['the Blank Site', () => makeStartSite('blank', null, 'Corner Shop')],
    ['an unknown template (a Blank Site)', () => makeStartSite('template', 'gone', null)],
    ...SITE_TEMPLATES.map((t): [string, () => Site] => [
      `the ${t.id} template`,
      () => makeStartSite('template', t.id, null),
    ]),
    ...SITE_TEMPLATES.map((t): [string, () => Site] => [
      `Describe It's fallback to ${t.id}`,
      () => siteFromDescription('not an answer', t.id),
    ]),
  ];
  for (const [name, make] of starts) {
    it(`publishes ${name} with no route problem`, async () => {
      const site = make();
      expect([...checkRoutes(site.pages)]).toEqual([]);
      expect(await blockingOf(site)).toEqual([]);
    });
  }

  it('keeps a Blank Site publishable through every header and footer layout and a new header', async () => {
    let site = makeStartSite('blank', null, 'Corner Shop');
    for (const slot of [SITE_HEADER, SITE_FOOTER]) {
      const own = site.sections.find((s) => s.pageId === slot)!;
      for (const v of variantsOf(own.kind)) {
        site = swapSectionLayout(site, own.id, v.id);
        expect(await blockingOf(site), `${v.id}`).toEqual([]);
      }
    }
    const header = site.sections.find((s) => s.pageId === SITE_HEADER)!;
    const fresh = {
      ...buildSection('header.classic', chromeContent(site, 'header')),
      pageId: SITE_HEADER,
    };
    site = { ...site, sections: site.sections.map((s) => (s.id === header.id ? fresh : s)) };
    expect(JSON.stringify(site)).not.toContain('/contact');
    expect(await blockingOf(site)).toEqual([]);
  });
});
