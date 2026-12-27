// What the MCP's knowledgebase tools and the CLI's commands share (docs/specs/024-agents/
// knowledgebase-for-agents.md): the routes' paths and the trust fields every answer carries.
export { jsonBody, knowledgePath } from './paths';
export {
  LabelChangeStopped,
  changeLabels,
  labelPage,
  labelRowsOf,
  listLabels,
  type LabelRow,
} from './labels';
export {
  AI_EDITING_VALUES,
  aiEditingFieldsOf,
  aiEditingLine,
  type AiEditingFields,
} from './ai-editing';
export {
  applyPageCommentChanges,
  listPageComments,
  listedPageThread,
  requestApproval,
  type ListedPageThread,
} from './page-feedback';
export {
  REVIEW_PERIODS,
  pageRefOf,
  resultTrustOf,
  reviewPeriodLine,
  reviewPeriodOf,
  treeRowLine,
  treeRowOf,
  trustFieldsOf,
  trustLine,
  healthLine,
  type ReviewPeriod,
  type TreeRowFields,
  type TrustFields,
} from './trust';
export { sourceHitOf } from './source-hit';
// Picture URLs fetched into the gallery before a write (@liveworkspace/agent-verbs images/picture-urls.ts).
export {
  PICTURE_URLS_MAX as PAGE_PICTURE_URLS_MAX,
  withPictureUrlsUploaded,
} from '@liveworkspace/agent-verbs/images/picture-urls';
export {
  AUDIENCE_WORDS,
  CourseAssignStopped,
  assignCourse,
  courseNamed,
  courseRowOf,
  listCourses,
  peopleNamed,
  type CourseAssign,
  type CourseAssigned,
  type CourseRow,
} from './courses';
