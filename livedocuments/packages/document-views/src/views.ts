// What this product binds into the shared views (@liveworkspace/document-views/document): its pages, its layouts and
// the fields only its own elements have.
import {
  articleSummaries,
  pageSummaries,
  readabilityWords,
  WORKBENCH_SELECTION_MAX_REFS,
  type PagesView,
  type ViewDoor,
} from '@livedocuments/api-schema';
import {
  articleMarkdownWithPictures,
  backdropOf,
  elementIdsOnPage,
  holdsAsContainer,
  layOutPages,
  pagesOf,
  PAGE_SIZES,
  tabPageDesignOf,
} from '@livedocuments/document';
import { layoutCatalogueFor } from '@livedocuments/templates';
import type { ViewResult } from '@liveworkspace/document-views/budget';
import {
  createDocumentViews,
  createPagesView,
  type ViewModel,
} from '@liveworkspace/document-views/document';
import { flagAttribute } from '@liveworkspace/document-views/view-attribute';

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
  // A zone holding one gallery picture reads `![alt](<id>)`, as write_article takes it.
  markdownOf: articleMarkdownWithPictures,
  layoutsFor: (kind) => layoutCatalogueFor(kind).layouts,
  // The design every page wears but one with its own (docs/specs/011-theme/page-designs.md "Agents").
  tabFacts: (tab) => {
    const tabDesign = tabPageDesignOf(tab);
    return tabDesign && { line: `tab design ${JSON.stringify(tabDesign)}`, json: { tabDesign } };
  },
});

export const { buildViewModel, headerFactsOf, renderView, diffView, selectionReference } =
  createDocumentViews({
    pagesOf,
    pagesView,
    // A closed shape holding what sits inside (docs/specs/008-canvas/canvas-and-palette.md).
    attributesOf: (el) =>
      el.type === 'shape' && holdsAsContainer(el) ? [flagAttribute('container')] : [],
    attributeFields: ['container'],
    // A text's pinned Backdrop (docs/specs/011-theme/page-designs.md "Backdrop per text box"); Auto prints nothing.
    styleAttributesOf: (el) => {
      const backdrop = backdropOf(el);
      return backdrop ? [{ key: 'backdrop', value: backdrop, text: `backdrop=${backdrop}` }] : [];
    },
    app: 'livedocuments',
    selectionMaxRefs: WORKBENCH_SELECTION_MAX_REFS,
  });
