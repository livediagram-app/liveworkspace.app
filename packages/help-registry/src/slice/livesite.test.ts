import { describe, expect, it } from 'vitest';
import * as design from './livedesign';
import * as site from './livesite';

const pathOf = (a: { categorySlug: string; slug: string }) => `${a.categorySlug}/${a.slug}`;

// What a site does not have (livesite/docs/specs/002-project-scope/not-in-livesite.md), and what it has its own of.
const CUT = [
  'pages/logo-pages',
  'pages/logo-pages/pen-and-points',
  'pages/photo-pages',
  'pages/photo-pages/make-sizes',
  'pages/model-pages',
  'about/what-is-livedesign',
  'about/why-livedesign',
  'getting-started/your-first-design',
  'developers/cli/livedesign-commands',
];

// livesite's own help scope (liveworkspace/docs/specs/017-help/help-centre.md "livesite").
describe('livesite’s help slice', () => {
  it('holds only articles that apply to livesite', () => {
    expect(site.articles.length).toBeGreaterThan(150);
    expect(site.articles.filter((a) => !a.apps.includes('livesite'))).toEqual([]);
  });

  // The worked API examples (Working with Designs and its two children) stay livedesign's: they draw logo and photo
  // pages. Since launch the CLI, the AI clients' setup and workbenches list livesite like every app
  // (livesite/docs/specs/005-project-roadmap/build-plan.md step 12), and livesite has its own CLI Commands.
  it('shows every article livedesign’s help does, but what a site does not have and the worked API examples', () => {
    const shown = new Set(site.articles.map(pathOf));
    const missing = design.articles
      .map(pathOf)
      .filter((p) => !shown.has(p))
      .filter((p) => !CUT.includes(p));
    expect(missing).toEqual([
      'developers/working-with-designs',
      'developers/working-with-designs/edit-operations',
      'developers/working-with-designs/images-and-pages',
    ]);
    expect(shown.has('developers/cli/livesite-commands')).toBe(true);
    expect(CUT.filter((p) => shown.has(p))).toEqual([]);
  });

  it('has its own About, Start a Site, Your Site and Publishing', () => {
    const shown = new Set(site.articles.map(pathOf));
    for (const path of [
      'about/what-is-livesite',
      'about/why-livesite',
      'getting-started/start-a-site',
      'site/pages-and-routes',
      'site/breakpoints-and-overrides',
      'site/section-library',
      'site/components',
      'site/theme-studio',
      'site/connected-content',
      'publishing/publish-your-site',
      'publishing/custom-domains',
      'publishing/speed',
      'publishing/seo',
      'publishing/reporting-a-site',
    ])
      expect(shown.has(path), path).toBe(true);
    expect(site.featureCategories.slice(0, 2).map((c) => c.slug)).toEqual(['site', 'publishing']);
  });

  it('never names livedesign in what people read, and calls its item a site', () => {
    const words = [
      ...site.articles.flatMap((a) => [a.title, a.description, a.category, a.group ?? '']),
      ...site.categories.flatMap((c) => [c.title, c.description]),
    ]
      .join('\n')
      // A site can start from a livedesign wireframe: the one place its help names livedesign as itself.
      .replaceAll('a livedesign wireframe', 'a wireframe');
    expect(words).not.toContain('livedesign');
    expect(words).not.toMatch(/\b(your|this|the) designs?\b/i);
    expect(site.categories.find((c) => c.slug === 'about')!.title).toBe('About livesite');
    expect(site.articles.find((a) => a.slug === 'design-not-loading')!.title).toBe(
      'A Site Will Not Load',
    );
  });

  it('looks articles up and searches them', () => {
    const first = site.articles[0]!;
    expect(site.getArticlesByCategory(first.categorySlug)).toContain(first);
    expect(site.searchArticles('custom domain')[0]?.slug).toBe('custom-domains');
    expect(site.searchArticles('breakpoint')[0]?.slug).toBe('breakpoints-and-overrides');
    expect(site.getCategoryGroups('site').map((g) => g.group)).toEqual([
      'Pages and Layout',
      'Look and Content',
    ]);
    expect(
      site.articleTelemetryId(site.articles.find((a) => pathOf(a) === 'site/components')!),
    ).toBe('site-components');
  });
});
