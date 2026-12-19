// @livediagram/diagram-lint: how a tab is drawn, checked (docs/specs/024-agents/diagram-lint.md).

export { lintGraph, lintTab, type LintOptions } from './lint';
export { canUntangle, tangleOf, untangleGraph, type Untangled } from './untangle';
export { coloursSet } from './colours-set';
export { withoutFindings } from './without-findings';
export {
  formatLintReport,
  lintFooterPart,
  lintSummaryLine,
  lintVerdict,
} from '@liveworkspace/diagram-lint/format';
export { compareGraphLayouts, formatCompareTable, parseCompareDimensions } from './compare';
export { consoleLintLogger, type LintLogger } from '@liveworkspace/diagram-lint/log';
export type { LintSource } from './context';
export * from './constants';
export { checkTab, isFileNameAlt, problemCount, type DiagramCheck } from './check';
export {
  CHECK_FIX_LABELS,
  CHECK_NAME_MAX,
  explainFindings,
  type CheckFinding,
  type CheckFix,
  type CheckFixAction,
  type CheckKind,
} from './explain';
export {
  canFixAll,
  CHECK_GROUP_SHOWN,
  CHECK_KIND_TITLES,
  groupFindings,
  type CheckGroup,
} from './finding-groups';
