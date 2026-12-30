// The shared SVG render (@liveworkspace/design-model/svg-render) of a site's tab: its elements, and any pages left from
// the fork.
import {
  createPagesRender,
  createSvgRender,
  pageExportFrame,
  tabWireframeFrameTheme,
  type RenderElementsOptions,
} from '@liveworkspace/design-model';
import type { Element } from './element-types';
import { layOutPages, pagesOf, type Page } from './page';
import { isSectionThreadHost } from './site/section-threads';
import type { Tab } from './tab-type';

// A section's comment host is never drawn (docs/specs/006-site/site-snapshots.md "Site tabs").
export const renderElementsToSvg = createSvgRender({
  hidden: (el) => isSectionThreadHost(el as Element),
});

export const { laidOutPagesOf, renderPageToSvg, renderPagesToSvg } = createPagesRender<
  Tab,
  Page,
  Omit<RenderElementsOptions, 'frame'>
>({
  pagesOf,
  layOutPages,
  renderElementsToSvg,
  frameOf: (tab, page, opts) =>
    pageExportFrame(page, {
      frameTheme: tabWireframeFrameTheme(tab),
      idPrefix: `pg-${page.index}`,
      // The page's own picture too, from the same resolver as its image elements.
      imageHref: opts.resolveImageHref,
    }),
});
