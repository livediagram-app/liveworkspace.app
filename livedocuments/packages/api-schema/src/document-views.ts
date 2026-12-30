// Document views (docs/specs/024-agents/document-views.md; blueprint document-views.md, VW49): the shared view names,
// query and JSON forms (@liveworkspace/document-views/tab-views) with this product's page kinds, and its `pages` view.
import type { PageDesign, PageKind } from '@livedocuments/document';
import type * as views from '@liveworkspace/document-views/tab-views';
import type { Elision } from '@liveworkspace/document-views/tab-views';
import type { ArticleSummary, PageSummary } from './pages';

export {
  VIEW_NAMES,
  LINT_VIEW_NAME,
  DOCUMENT_VIEW_NAMES,
  TAB_VIEW_NAMES,
  VIEW_DOORS,
  VIEW_QUERY,
  VIEW_PARAMETERS,
  VIEW_REQUIRED,
  VIEW_BUDGET_MAX,
  REF_INPUT_MAX_LENGTH,
  FIND_QUERY_MAX_LENGTH,
  UNKNOWN_VIEW_ERROR,
  INVALID_VIEW_VALUE_ERROR,
  FIND_FIELDS,
  isTabViewName,
  isViewDoor,
  type ViewName,
  type DocumentViewName,
  type TabViewName,
  type ViewDoor,
  type ViewQueryParameter,
  type ViewEnd,
  type ViewEdgeJson,
  type ViewAttributeJson,
  type FreehandRunJson,
  type OutlineNode,
  type Elision,
  type FindField,
} from '@liveworkspace/document-views/tab-views';

export type ViewHeader = views.ViewHeader<PageKind>;
export type OutlineView = views.OutlineView<ViewHeader>;
export type GraphView = views.GraphView<ViewHeader>;
export type LayoutView = views.LayoutView<ViewHeader>;
export type CommentsView = views.CommentsView<ViewHeader>;
export type ShowView = views.ShowView<ViewHeader>;
export type ShowSelectedView = views.ShowSelectedView<ViewHeader>;
export type FindView = views.FindView<ViewHeader>;
export type DiffView = views.DiffView<ViewHeader>;
export type OverviewTab = views.OverviewTab<ViewHeader>;
export type OverviewView = views.OverviewView<OverviewTab>;

// The `pages` view (docs/specs/024-agents/pages-for-agents.md "Reading: the pages view"): an
// a Pages tab's pages, the refs of what is on each, its articles as Markdown, and the layouts on
// offer. `pages` and `articles` are empty on a tab in another mode.
export type PagesView = {
  header: ViewHeader;
  pagesMode: boolean;
  pages: (PageSummary & { refs: string[] })[];
  articles: (ArticleSummary & { markdown: string })[];
  layouts: { kind: PageKind; layouts: { id: string; label: string }[] }[];
  // The tab's page design, as stored; absent when it has none.
  tabDesign?: PageDesign;
  elision: Elision;
};
