// Re-inking a page's content for a new fill (docs/specs/007-editor/pages-mode.md "Re-inking"): one copy for every pages
// product, @liveworkspace/element-model/page-ink, bound to this model's pages, layers and picture tones.
import { pageInkOf } from '@liveworkspace/element-model/page-ink';
import type { Element, Tab } from './index';
import { isLayerVisible, layerBands } from '@liveworkspace/document-model/layers';
import { layOutPages, pagesOf, rowPageAt, type LaidOutPage, type Page } from './page';
import { elementAnchorPoint, pageFillTone } from './page-content';

export {
  EMPTY_INK_MEMORY,
  type InkMemory,
  type InkRecall,
} from '@liveworkspace/element-model/page-ink';

/** A page and the background it now wears, for pagesInkFor. */
export type PageInk = { pageId: string; background: Page['background'] };

export const { pagesInkFor, pageInkFor, withPageInkFor } = pageInkOf<
  Element,
  NonNullable<Page['background']>,
  LaidOutPage,
  NonNullable<Tab['layers']>
>({
  // Each called through a function of its own: page.ts and this file load each other, so a bare name can be read before
  // it is there.
  pagesOf: (tab) => layOutPages(pagesOf(tab)),
  pageAt: (pages, at) => rowPageAt(pages, at),
  anchorOf: (el, index) => elementAnchorPoint(el, index),
  bandsOf: (elements, layers) =>
    layerBands(elements, layers, { includeHidden: true }).map((b) => ({
      elements: b.elements,
      hidden: !isLayerVisible(b.layer),
    })),
  toneOf: (fill) => pageFillTone(fill),
});
