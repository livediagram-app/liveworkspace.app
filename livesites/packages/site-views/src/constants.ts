// The view constants (docs/specs/024-agents/blueprints/site-views.md "Constants and configuration"): the ones every
// product's views share, and the query bounds, which are wire contract, kept beside the view names (VW53).
export * from '@liveworkspace/document-views/constants';
export {
  FIND_QUERY_MAX_LENGTH,
  REF_INPUT_MAX_LENGTH,
  VIEW_BUDGET_MAX,
} from '@livesites/api-schema';
