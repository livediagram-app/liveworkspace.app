// Every site template, built with the real renderer (docs/specs/040-publishing/publishing.md "Budgets"): no blocking
// problem, and the home page's HTML with the CSS it links under the 60 KB budget before pictures.
import { renderSitePage } from '@livesite/design/site';
import { buildSiteFromTemplate, SITE_TEMPLATES } from '@livesite/templates/site';
import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { byteLength } from './hash';
import { bakeryInput } from './testing/build-input';

const BUDGET = 60 * 1000;

describe('the site templates, published', () => {
  for (const template of SITE_TEMPLATES) {
    it(`builds ${template.id} with the home page under budget`, async () => {
      const site = buildSiteFromTemplate(template);
      const { files, problems } = await buildSite(
        bakeryInput({ render: (s, pageId) => renderSitePage(s, pageId) }, site),
      );
      expect(problems.filter((p) => p.blocking)).toEqual([]);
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
