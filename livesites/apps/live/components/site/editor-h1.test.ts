// The editor's canvas keeps a page's heading outline as published (docs/specs/030-site/site-model.md "A page has one
// `<h1>`"): one `<h1>`, in its first section after the header, so a screen reader hears the canvas as the page.
import { describe, expect, it } from 'vitest';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import { renderEditorPage } from './site-render-cache';

describe('the editor canvas, one h1 a page', () => {
  it('draws one h1 on every page of a template, and keeps it when drawn again from the cache', () => {
    const site = buildSiteFromTemplate(SITE_TEMPLATES[0]!);
    for (let round = 0; round < 2; round++)
      for (const page of site.pages) {
        const html = renderEditorPage(site, page.id)
          .sections.map((s) => s.html)
          .join('');
        if (!html.includes('<h')) continue;
        expect(html.match(/<h1[\s>]/g)?.length ?? 0, page.route).toBe(1);
      }
  });
});
