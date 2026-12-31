// Re-inking a page's content for a new fill (docs/specs/007-editor/pages-mode.md "Re-inking"): one copy for every pages
// product, @liveworkspace/element-model/page-ink, over these pages, layers and picture tones. A product binds how it
// reads its pages and lays them out.
import { pageInkOf } from '@liveworkspace/element-model/page-ink';
import type { Element } from './element-union';
import { isLayerVisible, layerBands, type Layer } from './layers';
import { rowPageAt } from './page-layout';
import type { LaidOut, Page, PageBackground, PagedTab } from './page';
import { elementAnchorPoint, pageFillTone } from './page-content';

export {
  EMPTY_INK_MEMORY,
  type InkMemory,
  type InkRecall,
} from '@liveworkspace/element-model/page-ink';

/** A page and the background it now wears, for pagesInkFor. */
export type PageInk = { pageId: string; background: Page['background'] };

/** How a product reads a tab's pages and lays them out. */
export type PagesModel<P extends Page> = {
  pagesOf: (tab: PagedTab) => P[];
  layOutPages: (pages: readonly P[]) => LaidOut<P>[];
};

export const createPageInk = <E extends Element, P extends Page>({
  pagesOf,
  layOutPages,
}: PagesModel<P>) =>
  pageInkOf<E, PageBackground, LaidOut<P>, Layer[]>({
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
