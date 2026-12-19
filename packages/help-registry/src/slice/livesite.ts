// livesite's slice of the one help catalogue (./make.ts): what @livesite/help-registry exports, for its editor's
// search panel, CLI and MCP.
//
// An interim slice (livesite/docs/specs/016-platform/platform-registration.md "Help centre"): livesite is not a help
// scope yet (no AppId, no edition, no articles of its own), and it was forked from livedesign with its wireframe pages,
// so its slice is livedesign's articles and categories, in livedesign's reading order, less the articles about the
// page kinds livesite does not have (logo, photo and 3D model pages, livesite/docs/specs/002-project-scope/
// not-in-livesite.md), with the product's name and its item, a Site, swapped in the words people read. The paths are
// unchanged, and on livesite.app/help the help centre's Worker answers them from All Apps (it knows no `livesite`
// scope). When livesite becomes a scope this file becomes `createSlice('livesite', own, sharedArticles, ORDER)` like
// its siblings.

import * as design from '../catalogue/livedesign';
import { ORDER } from '../catalogue/order/livedesign';
import { sharedArticles } from '../catalogue/shared';
import { createHelpRegistry } from '../registry';
import type { Article, Category } from '../types';
import { createSlice } from './make';

export { articleHref, categoryHref } from '../hrefs';
export { COMMUNITY_HELP, type CommunityHelpArticle } from '../community';
export { articlePath } from '../telemetry';
export { topCategorySlug, type Article, type Category } from '../types';

/** The articles about pages livesite does not have: they stay in livedesign's help alone. */
export const NOT_IN_LIVESITE: ReadonlySet<string> = new Set([
  'logo-pages',
  'pen-and-points',
  'photo-pages',
  'make-sizes',
  'model-pages',
]);

// "A Design", "your designs": livedesign's item, which in livesite is a Site. Only where the word names the item (after
// an article or a possessive, or as a title's own word), never the verb ("design a page") or the Design panel.
const ITEM_AFTER =
  /\b(a|A|the|The|your|Your|this|This|each|Each|every|Every|new|New|another|Another|my|My|one|One)( )design(s?)\b/g;
const TITLE_ITEM = /\bDesign(s?)\b/g;

/** `text` with livedesign's name read as livesite's, and its item, a design, as a site. */
export function renamed(text: string): string {
  return text
    .replace(/livedesign(’|')(?!s)/g, 'livesite$1s')
    .replaceAll('livedesign', 'livesite')
    .replace(
      ITEM_AFTER,
      (_m, before: string, space: string, s: string) => `${before}${space}site${s}`,
    );
}

/** A title: every "Design" is the item there ("Your First Design", "A Design Will Not Load"). */
function renamedTitle(text: string): string {
  return renamed(text).replace(TITLE_ITEM, (_m, s: string) => `Site${s}`);
}

const article = (a: Article): Article => ({
  ...a,
  title: renamedTitle(a.title),
  description: renamed(a.description),
  keywords: renamed(a.keywords),
  category: renamed(a.category),
  ...(a.group !== undefined && { group: renamed(a.group) }),
});
const category = (c: Category): Category => ({
  ...c,
  title: renamedTitle(c.title),
  description: renamed(c.description),
});

// livedesign's slice, without the cut page kinds' articles, as its help words it (Article.byApp), then the names
// swapped in what people read. Filtered before the slice is made, so each category's count is livesite's own.
const designSlice = /* @__PURE__ */ createSlice(
  'livedesign',
  { ...design, articles: design.articles.filter((a) => !NOT_IN_LIVESITE.has(a.slug)) },
  sharedArticles,
  ORDER,
);

export const articles: Article[] = /* @__PURE__ */ designSlice.articles.map(article);
export const categories: Category[] = /* @__PURE__ */ designSlice.categories.map(category);

export const {
  featureCategories,
  getArticlesByCategory,
  getCategoryGroups,
  getSubArticles,
  searchArticles,
} = /* @__PURE__ */ createHelpRegistry(categories, articles);

export const { TELEMETRY_ID_OVERRIDES, articleTelemetryId, helpPathTelemetryId } = designSlice;
