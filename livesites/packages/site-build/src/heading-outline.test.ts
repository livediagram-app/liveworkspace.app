// Every page of every site template has a sound heading outline (docs/specs/030-site/site-model.md "A page has one
// `<h1>`"): exactly one `<h1>`, and no heading level skipped on the way down. A stat's figure and a plan's price wear a
// heading's look but are not headings, so neither breaks it.
import { renderSitePage, SITE_FOOTER, SITE_HEADER } from '@livesites/design/site';
import {
  buildSection,
  buildSiteFromTemplate,
  SITE_TEMPLATES,
  variantsOf,
} from '@livesites/templates/site';
import { describe, expect, it } from 'vitest';

/** The levels of a page's headings, in document order. */
const levels = (html: string): number[] =>
  [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));

/** The first problem in an outline, or null: not one h1, or a level skipped going down. */
function outlineProblem(found: number[]): string | null {
  const ones = found.filter((l) => l === 1).length;
  if (ones !== 1) return `${ones} h1s`;
  for (let i = 1; i < found.length; i++)
    if (found[i]! > found[i - 1]! + 1) return `h${found[i - 1]} then h${found[i]}`;
  return null;
}

describe('every template page’s heading outline', () => {
  for (const template of SITE_TEMPLATES) {
    it(`${template.id}: one h1 a page, no level skipped`, () => {
      const site = buildSiteFromTemplate(template);
      for (const page of site.pages) {
        if (page.id === SITE_HEADER || page.id === SITE_FOOTER) continue;
        const html = renderSitePage(site, page.id).html;
        expect(outlineProblem(levels(html)), `${template.id} ${page.route}`).toBeNull();
        // Within a section, headings in one style are one level (every plan's name, every member's), its first heading
        // (the section's own) aside.
        for (const body of html.split('<section').slice(1)) {
          const byStyle = new Map<string, Set<string>>();
          for (const m of [...body.matchAll(/<h([1-6]) class="ls-text ls-t-(\w+)/g)].slice(1)) {
            byStyle.set(m[2]!, (byStyle.get(m[2]!) ?? new Set()).add(m[1]!));
          }
          for (const [style, found] of byStyle)
            expect(found.size, `${template.id} ${page.route} ${style}`).toBe(1);
        }
      }
    });
  }
});

describe('figures are not headings', () => {
  it('draws every Stats figure and every Pricing price as a paragraph, in its heading look', () => {
    const base = buildSiteFromTemplate(SITE_TEMPLATES[0]!);
    const home = base.pages[0]!;
    for (const kind of ['stats', 'pricing'] as const) {
      for (const v of variantsOf(kind)) {
        const section = { ...buildSection(v.id), pageId: home.id };
        const site = { ...base, sections: [...base.sections, section] };
        const html = renderSitePage(site, home.id).html;
        const sectionHtml = html.slice(html.indexOf(`data-section="${section.id}"`));
        const body = sectionHtml.slice(0, sectionHtml.indexOf('</section>'));
        const headings = [...body.matchAll(/<h[1-6][^>]*>([^<]*)</g)].map((m) => m[1]);
        // Its section heading alone: no figure or price among them.
        expect(
          headings.every((t) => !/^[\d£$€%.,+\s]+$|^Price$/.test(t!)),
          v.id,
        ).toBe(true);
      }
    }
  });
});
