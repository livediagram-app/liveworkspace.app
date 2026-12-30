// The views as a product binds them, for the tests: pages as stored (one infographic page when a tab stores none), and
// no fields of its own.
import type { Tab } from '@liveworkspace/document-model';
import {
  createDocumentViews,
  createPagesView,
  type DocumentViewRules,
  type ViewPage,
} from '../index';

type StoredPage = ViewPage & { kind?: string };
const storedPages = (tab: Tab): StoredPage[] => {
  const { pages } = tab as { pages?: StoredPage[] };
  return pages?.length ? pages : [{ id: 'page-1' }];
};
const kindOf = (page: StoredPage) => page.kind ?? 'infographic';

export const testRules: DocumentViewRules = {
  pagesOf: storedPages,
  pagesView: createPagesView({
    pageSummaries: (tab) =>
      storedPages(tab).map((page, i) => ({
        place: i + 1,
        id: page.id,
        name: page.name ?? null,
        kind: kindOf(page),
        rect: { x: 0, y: 0, width: 800, height: 600 },
        background: null,
        locked: false,
        flow: null,
      })),
    articleSummaries: () => [],
    idsOnPages: (tab) => () => tab.elements.map((el) => el.id),
    sizeName: () => 'A4',
    readabilityWords: () => null,
    markdownOf: () => '',
    layoutsFor: (kind) => [{ id: `${kind}-plain`, label: 'Plain' }],
  }),
  app: 'appname',
  selectionMaxRefs: 20,
};

export const { buildViewModel, headerFactsOf, renderView, diffView, selectionReference } =
  createDocumentViews(testRules);
