// livepeople's slice of the one help catalogue (./make.ts): what @livepeople/help-registry exports, for its editor's
// search panel, CLI and MCP (liveworkspace/docs/specs/017-help/help-centre.md). Its own articles, and the shared ones
// that are true of a person's file.

import * as own from '../catalogue/livepeople';
import { ORDER } from '../catalogue/order/livepeople';
import { sharedArticles } from '../catalogue/shared';
import { createSlice } from './make';

export { articleHref, categoryHref } from '../hrefs';
export { COMMUNITY_HELP, type CommunityHelpArticle } from '../community';
export { articlePath } from '../telemetry';
export { topCategorySlug, type Article, type Category } from '../types';

export const {
  articles,
  categories,
  featureCategories,
  getArticlesByCategory,
  getCategoryGroups,
  getSubArticles,
  searchArticles,
  TELEMETRY_ID_OVERRIDES,
  articleTelemetryId,
  helpPathTelemetryId,
} = /* @__PURE__ */ createSlice('livepeople', own, sharedArticles, ORDER);
