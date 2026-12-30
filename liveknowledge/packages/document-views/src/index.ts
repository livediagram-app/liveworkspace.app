// @liveknowledge/document-views (docs/specs/024-agents/document-views.md): read-only text projections of a tab, each a
// pure function of it. The views are the shared ones; `views.ts` binds this product's pages into them. The api and the
// CLI render through `renderView`; `overviewView` summarises a document and `diffView` compares two reads of a tab.
export * from '@liveworkspace/document-views/constants';
// The query bounds are wire contract, kept beside the view names (VW53).
export {
  FIND_QUERY_MAX_LENGTH,
  REF_INPUT_MAX_LENGTH,
  VIEW_BUDGET_MAX,
} from '@liveknowledge/api-schema';
export {
  estimateTokens,
  type ViewFit,
  type ViewResult,
} from '@liveworkspace/document-views/budget';
export {
  commentHosts,
  editedAge,
  headerLine,
  overviewView,
  PERSON_ID_FIELDS,
  threadListingLines,
  type HeaderFacts,
  type OverviewTabInput,
  type ViewContext,
  type ViewModel,
  type ViewRequest,
} from '@liveworkspace/document-views/document';
export {
  buildViewModel,
  diffView,
  headerFactsOf,
  pagesView,
  renderView,
  selectionReference,
} from './views';
