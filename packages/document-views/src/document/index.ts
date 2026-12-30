// Read-only text projections of a tab of the shared document elements (docs/specs/024-agents/document-views.md in each
// document product), each a pure function of it. A product binds how it reads pages once (`createDocumentViews`); its
// api and CLI render through `renderView`, `overviewView` summarises a document and `diffView` compares two reads.
import { diffView } from './diff';
import { buildViewModel, headerFactsOf } from './model';
import { renderView } from './render-view';
import type { DocumentViewRules } from './rules';
import { selectionReference } from './selection-reference';

export type { DocumentViewRules, PagedTab, ViewPage } from './rules';
export { type ViewContext, type ViewModel } from './model';
export { headerLine, type HeaderFacts } from './header';
export { type ViewRequest } from './render-view';
export { overviewView, editedAge, type OverviewTabInput } from './overview';
export { PERSON_ID_FIELDS } from './show';
export { commentHosts, threadListingLines } from './comments';
export { createPagesView, itemLines, type PagesViewRules } from './pages';

type Bound<F> = F extends (rules: DocumentViewRules, ...rest: infer Rest) => infer Result
  ? (...rest: Rest) => Result
  : never;

export type DocumentViews = {
  buildViewModel: Bound<typeof buildViewModel>;
  headerFactsOf: Bound<typeof headerFactsOf>;
  renderView: Bound<typeof renderView>;
  diffView: Bound<typeof diffView>;
  selectionReference: Bound<typeof selectionReference>;
};

export function createDocumentViews(rules: DocumentViewRules): DocumentViews {
  return {
    buildViewModel: (...rest) => buildViewModel(rules, ...rest),
    headerFactsOf: (...rest) => headerFactsOf(rules, ...rest),
    renderView: (...rest) => renderView(rules, ...rest),
    diffView: (...rest) => diffView(rules, ...rest),
    selectionReference: (...rest) => selectionReference(rules, ...rest),
  };
}
