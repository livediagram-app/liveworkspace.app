// livesites's slice of the one help catalogue (./make.ts): what @livesites/help-registry exports, for its editor's
// search panel, CLI and MCP (liveworkspace/docs/specs/017-help/help-centre.md "livesites"). Its own articles, the ones
// it shares with livedesign alone and those every app shares, each listing livesites where it applies.

import * as own from '../catalogue/livesites';
import { ORDER } from '../catalogue/order/livesites';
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
} = /* @__PURE__ */ createSlice('livesites', own, sharedArticles, ORDER);
