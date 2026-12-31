// The lookups over a help catalogue: what the help centre browses and searches for a scope, and what an editor's
// search panel ranks over its app's slice. Each view (the whole catalogue for a scope, catalogue/index.ts; one app's
// slice, slice/<app>.ts) builds them once from its articles and categories (createHelpRegistry), so the data stays
// in the catalogue and the lookups stay one copy.

import { rankArticles } from './search';
import type { Article, Category } from './types';

export { rankArticles } from './search';

export type HelpRegistry = {
  /** The feature-guide categories, in catalogue order. */
  featureCategories: Category[];
  getArticlesByCategory: (categorySlug: string) => Article[];
  getCategoryGroups: (categorySlug: string) => { group: string; articles: Article[] }[];
  getSubArticles: (parentSlug: string) => Article[];
  searchArticles: (query: string) => Article[];
};

export function createHelpRegistry(
  categories: readonly Category[],
  articles: readonly Article[],
): HelpRegistry {
  const getArticlesByCategory = (categorySlug: string): Article[] =>
    articles.filter((a) => a.categorySlug === categorySlug);

  /**
   * A feature category's landing cards, split into sub-category groups in the
   * category's `groups` order, else the order each group first appears in the articles. Used by the category
   * index to render grouped sections (e.g. Palette's Selection Modes / Elements
   * / Palette Settings). A category whose landings have no `group` collapses to
   * a single section with an empty `group` label, so callers can render a plain
   * grid unchanged.
   */
  const getCategoryGroups = (categorySlug: string): { group: string; articles: Article[] }[] => {
    const items = getArticlesByCategory(categorySlug);
    const groups: { group: string; articles: Article[] }[] = [];
    for (const article of items) {
      const label = article.group ?? '';
      const existing = groups.find((g) => g.group === label);
      if (existing) existing.articles.push(article);
      else groups.push({ group: label, articles: [article] });
    }
    // A category may fix its groups' order; a group it does not name keeps its place after the named ones.
    const order = categories.find((c) => c.slug === categorySlug)?.groups ?? [];
    const rank = (g: string) => (order.includes(g) ? order.indexOf(g) : order.length);
    return groups.sort((a, b) => rank(a.group) - rank(b.group));
  };

  const getSubArticles = (parentSlug: string): Article[] =>
    articles.filter((a) => a.parentSlug === parentSlug);

  const searchArticles = (query: string): Article[] => rankArticles(articles, query);

  return {
    featureCategories: categories.filter((c) => c.kind === 'feature'),
    getArticlesByCategory,
    getCategoryGroups,
    getSubArticles,
    searchArticles,
  };
}

/** What a search ranks and a result row shows: an article's search fields (the search box's index, scope.ts
 *  searchIndex). A whole Article is one. */
export type SearchEntry = Pick<
  Article,
  'slug' | 'title' | 'description' | 'keywords' | 'category' | 'categorySlug' | 'apps'
>;
