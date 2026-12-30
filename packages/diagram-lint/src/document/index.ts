// The lint of a tab made of the shared document elements (docs/specs/024-agents/diagram-lint.md in each document
// product): how a tab is drawn, checked, and the fit of a drafted page's texts.

export { lintTab, type LintOptions } from './lint';
export { formatLintReport, lintFooterPart, lintSummaryLine, lintVerdict } from '../format';
export { consoleLintLogger, type LintLogger } from '../log';
export * from '../constants';
export { draftedFindings, drawnPx, FIT_MIN_PX, fitDraftedTexts, fitElement } from './fit-texts';
