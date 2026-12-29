import { describe, expect, it } from 'vitest';

import { COMPARED_TOOLS, comparisonProblems } from '@liveworkspace/comparisons';
import { THEMES } from '@livesites/design';
import { SITE_TEMPLATES } from '@livesites/templates/site';

import { COMPARISONS } from './alternatives';

// livesites's comparisons (packages/comparisons/README.md): the list drives the routes, their
// metadata, the hub and the sitemap, so its shape is checked by the shared comparisonProblems.
// product-claims.test.ts keeps out claims found false.
describe('the comparisons', () => {
  it('hold everything every page needs', () => {
    expect(comparisonProblems(COMPARISONS)).toEqual([]);
  });
});

// The site builders, compared at their own job (packages/comparisons/README.md "livesites").
describe('the site-builder comparisons', () => {
  it('compare livesites with the site builders people weigh it against', () => {
    expect(COMPARISONS.alternatives.map((a) => a.slug)).toEqual([
      'webflow',
      'framer',
      'squarespace',
      'wix',
    ]);
  });

  // No price, limit or plan content is written for a competitor: positioning only.
  it('state no competitor price or number', () => {
    for (const alt of COMPARISONS.alternatives) {
      for (const text of [...alt.rows.map((r) => r.them), ...alt.themBest]) {
        expect(text, alt.slug).not.toMatch(/[$€£]|\d/);
      }
    }
  });

  it('never call a competitor the best or the worst of anything', () => {
    const copy = JSON.stringify(COMPARISONS.alternatives);
    expect(copy).not.toMatch(/\b(?:best|worst|fastest|leading|unbeatable|only tool)\b/i);
  });

  it('tell our own price straight: free to publish, Pro for your own domain, never "no paid plan"', () => {
    for (const alt of COMPARISONS.alternatives) {
      const price = alt.rows.find((r) => r.label === 'Price')!;
      expect(price.us, alt.slug).toMatch(/Pro adds your own domain/);
      expect(JSON.stringify(alt), alt.slug).not.toMatch(
        /no paid (?:tier|plan)|nothing to upgrade|every feature (?:is )?free|unlimited/i,
      );
    }
  });

  it('say there is no importer, and what a site keeps connected instead', () => {
    for (const alt of COMPARISONS.alternatives) {
      const move = alt.faqs.find((f) => f.q.startsWith('Can I move my'));
      expect(move?.a, alt.slug).toMatch(new RegExp(`There is no ${alt.name} importer`));
    }
  });

  it('name the item a Site, never a design or a document', () => {
    const copy = JSON.stringify(COMPARISONS.alternatives);
    // "a design system" and "a design-led builder" are the competitors' words, not the item.
    expect(copy).not.toMatch(/\b(?:a|the|your|new) (?:design|document)s?\b(?![- ](?:system|led))/i);
  });

  it('say plainly where the all-in-one builders go further', () => {
    for (const slug of ['squarespace', 'wix']) {
      const alt = COMPARISONS.alternatives.find((a) => a.slug === slug)!;
      expect(alt.themBest.join(' '), slug).toMatch(/stores?/i);
      expect(alt.themBest.join(' '), slug).toMatch(/booking/i);
    }
  });
});

// The comparisons write the catalogue's sizes out ("25 logo layouts"); every mention must match it,
// so a template or layout added fails here until the comparisons follow.
describe('counts on the comparisons', () => {
  const copy = JSON.stringify(COMPARISONS.alternatives);
  const counted = (pattern: RegExp, words: Record<string, number> = {}) =>
    [...copy.matchAll(pattern)].map((m) =>
      /^\d+$/.test(m[1]!) ? Number(m[1]) : words[m[1]!.toLowerCase()],
    );

  it('match the templates', () => {
    for (const n of counted(/(\d+) (?:ready-made |starter |whole-site |website )?templates/g)) {
      expect(n).toBe(SITE_TEMPLATES.length);
    }
  });

  it('match the themes a picker offers (the seasonal ones are their looks’ own)', () => {
    const offered = THEMES.filter((t) => !('seasonal' in t && t.seasonal)).length;
    const counts = counted(/\b(\d+|twenty-[a-z]+) (?:one-click )?(?:whole-canvas )?themes\b/gi, {
      'twenty-four': 24,
      'twenty-five': 25,
    });
    for (const n of counts) expect(n).toBe(offered);
  });
});

// liveworkspace.app/compare lists every app's comparisons from the package's directory, so it must name this
// list's tools, in this order (packages/comparisons/README.md).
describe('the directory liveworkspace.app reads', () => {
  it('names the same tools in the same order', () => {
    expect(COMPARED_TOOLS.livesites.map(({ slug, name }) => ({ slug, name }))).toEqual(
      COMPARISONS.alternatives.map(({ slug, name }) => ({ slug, name })),
    );
  });
});
