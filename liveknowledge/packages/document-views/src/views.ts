// What this product binds into the shared views (@liveworkspace/document-views/document): its pages, its layouts.
import {
  articleSummaries,
  pageSummaries,
  readabilityWords,
  WORKBENCH_SELECTION_MAX_REFS,
  type PagesView,
  type ViewDoor,
} from '@liveknowledge/api-schema';
import {
  articleToMarkdown,
  elementIdsOnPage,
  layOutPages,
  pagesOf,
  PAGE_SIZES,
} from '@liveknowledge/document';
import { layoutCatalogueFor } from '@liveknowledge/templates';
import type { ViewResult } from '@liveworkspace/document-views/budget';
import {
  createDocumentViews,
  createPagesView,
  type ViewModel,
} from '@liveworkspace/document-views/document';

export const pagesView: (
  model: ViewModel,
  options?: { budget?: number; door?: ViewDoor },
) => ViewResult<PagesView> = createPagesView({
  pageSummaries: (tab) => pageSummaries(tab),
  articleSummaries,
  idsOnPages: (tab) => {
    const laid = layOutPages(pagesOf(tab));
    return (pageId) => elementIdsOnPage(tab.elements, laid, pageId);
  },
  sizeName: ({ size, orientation }) =>
    PAGE_SIZES[size][orientation === 'landscape' ? 'landscape' : 'portrait'],
  readabilityWords: (article) => readabilityWords(article.readability),
  markdownOf: (_tab, article) => articleToMarkdown(article),
  layoutsFor: (kind) => layoutCatalogueFor(kind).layouts,
});

export const { buildViewModel, headerFactsOf, renderView, diffView, selectionReference } =
  createDocumentViews({
    pagesOf,
    pagesView,
    app: 'liveknowledge',
    selectionMaxRefs: WORKBENCH_SELECTION_MAX_REFS,
  });
