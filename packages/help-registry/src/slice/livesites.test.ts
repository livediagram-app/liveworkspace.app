import { describe, expect, it } from 'vitest';
import * as site from './livesites';

const pathOf = (a: { categorySlug: string; slug: string }) => `${a.categorySlug}/${a.slug}`;

// What a site does not have (livesites/docs/specs/002-project-scope/not-in-livesites.md): its help lists no article
// about the pages livesites cut, nor about what the site editor has no control for. A site tab holds no loose
// elements, so the palette, the pointer modes, the element styling guides and the wireframe page kinds are livedesign's.
const CUT = [
  'pages/logo-pages',
  'pages/photo-pages',
  'pages/model-pages',
  'pages/wireframe-pages',
  'pages/bulk-create',
  'pages/wireframe-pages/inspect',
  'pages/wireframe-pages/prototypes',
  'about/what-is-livedesign',
  'about/why-livedesign',
  'getting-started/your-first-design',
  'developers/cli/livedesign-commands',
  'developers/working-with-designs',
  'palette/shapes',
  'palette/arrows',
  'palette/stickers',
  'selection-modes/eraser',
  'selection-modes/laser',
  'selection-modes/spotlight',
  'canvas/the-canvas',
  'tips-and-tricks/presenting-well',
];
const CUT_CATEGORIES = ['palette', 'selection-modes', 'pages'];

// livesites's own help scope (liveworkspace/docs/specs/017-help/help-centre.md "livesites").
describe('livesites’s help slice', () => {
  it('holds only articles that apply to livesites', () => {
    expect(site.articles.length).toBeGreaterThan(110);
    expect(site.articles.filter((a) => !a.apps.includes('livesites'))).toEqual([]);
  });

  // Since launch the CLI, the AI clients' setup and workbenches list livesites like every app
  // (livesites/docs/specs/005-project-roadmap/build-plan.md step 12), and livesites has its own CLI Commands.
  it('shows the platform guides a site shares, and none of what a site does not have', () => {
    const shown = new Set(site.articles.map(pathOf));
    expect(CUT.filter((p) => shown.has(p))).toEqual([]);
    expect(
      site.articles.filter((a) => CUT_CATEGORIES.includes(a.categorySlug.split('/')[0]!)),
    ).toEqual([]);
    expect(site.categories.filter((c) => CUT_CATEGORIES.includes(c.slug))).toEqual([]);
    for (const path of [
      'developers/cli/livesites-commands',
      'collaboration/comments',
      'collaboration/sharing',
      'account-and-data/connect-ai-mcp',
      'explorer/explorer-page',
      'privacy-and-security/offline-mode',
      'canvas/undo',
      'tools/ask-ai',
    ])
      expect(shown.has(path), path).toBe(true);
  });

  it('has its own About, Start a Site, Your Site and Publishing', () => {
    const shown = new Set(site.articles.map(pathOf));
    for (const path of [
      'about/what-is-livesites',
      'about/why-livesites',
      'getting-started/start-a-site',
      'site/pages-and-routes',
      'site/breakpoints-and-overrides',
      'site/section-library',
      'site/components',
      'site/style',
      'site/connected-content',
      'publishing/publish-your-site',
      'publishing/site-dashboard',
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
    expect(site.categories.find((c) => c.slug === 'about')!.title).toBe('About livesites');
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
