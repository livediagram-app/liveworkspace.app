import { describe, expect, it } from 'vitest';
import * as design from './livedesign';
import * as site from './livesite';

const pathOf = (a: { categorySlug: string; slug: string }) => `${a.categorySlug}/${a.slug}`;

// livesite's interim slice (livesite/docs/specs/016-platform/platform-registration.md "Help centre"): livedesign's
// help under livesite's name, less the page kinds livesite does not have, until livesite is a help scope of its own.
describe('livesite’s help slice', () => {
  it('holds livedesign’s articles, at the same paths and in the same order, less the cut page kinds’', () => {
    expect(site.articles.map(pathOf)).toEqual(
      design.articles.filter((a) => !site.NOT_IN_LIVESITE.has(a.slug)).map(pathOf),
    );
    expect(site.articles.some((a) => site.NOT_IN_LIVESITE.has(a.slug))).toBe(false);
    expect(site.articles.some((a) => a.slug === 'wireframe-pages')).toBe(true);
    expect(site.categories.map((c) => c.slug)).toEqual(design.categories.map((c) => c.slug));
    const pages = (s: typeof site | typeof design) =>
      s.categories.find((c) => c.slug === 'pages')!.articleCount;
    expect(pages(site)).toBeLessThan(pages(design));
  });

  it('never names livedesign in what people read, and calls its item a site', () => {
    const words = [
      ...site.articles.flatMap((a) => [a.title, a.description, a.category, a.group ?? '']),
      ...site.categories.flatMap((c) => [c.title, c.description]),
    ].join('\n');
    expect(words).not.toContain('livedesign');
    expect(words).toContain('livesite');
    expect(site.categories.find((c) => c.slug === 'about')!.title).toBe('About livesite');
    expect(site.articles.find((a) => a.slug === 'your-first-design')!.title).toBe(
      'Your First Site',
    );
    expect(site.articles.find((a) => a.slug === 'design-not-loading')!.title).toBe(
      'A Site Will Not Load',
    );
  });

  it('gives the possessive its s, and leaves the verb alone', () => {
    expect(site.renamed("livedesign’ pages and livedesign' API")).toBe(
      "livesite’s pages and livesite's API",
    );
    expect(site.renamed('Share your design, or design a page')).toBe(
      'Share your site, or design a page',
    );
  });

  it('looks articles up and searches them under the new name', () => {
    const first = site.articles[0]!;
    expect(site.getArticlesByCategory(first.categorySlug)).toContain(first);
    expect(site.searchArticles('livesite').length).toBeGreaterThan(0);
    expect(site.searchArticles('livedesign')).toEqual([]);
    expect(site.getCategoryGroups(first.categorySlug).flatMap((g) => g.articles)).toContain(first);
    expect(site.articleTelemetryId(first)).toBe(design.articleTelemetryId(first));
  });
});
