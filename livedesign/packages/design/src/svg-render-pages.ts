// The shared SVG renders (@liveworkspace/design-model) of a design's tab: its elements, and its pages with their photos
// and models.
import {
  createSvgRender,
  type RenderElementsOptions,
} from '@liveworkspace/design-model/svg-render';
import { createPagesRender } from '@liveworkspace/design-model/svg-render-pages';
import { modelOfPage } from './model-pages';
import { layOutPages, pagesOf, type Page } from './page';
import { pageExportFrame } from './page-frame';
import type { Tab } from './tab-type';
import { tabWireframeFrameTheme } from './wireframe-page';

export const renderElementsToSvg = createSvgRender();

type RenderOpts = Omit<RenderElementsOptions, 'frame'> & {
  // A photo page's composite by page id (docs/specs/031-photo/photo-pages.md "Exports and other views").
  resolvePhotoHref?: (pageId: string) => string | undefined;
};

export const { laidOutPagesOf, renderPageToSvg, renderPagesToSvg } = createPagesRender<
  Tab,
  Page,
  RenderOpts
>({
  pagesOf,
  layOutPages,
  renderElementsToSvg,
  frameOf: (tab, page, { resolvePhotoHref, resolveImageHref }) =>
    pageExportFrame(page, {
      frameTheme: tabWireframeFrameTheme(tab),
      idPrefix: `pg-${page.index}`,
      // The page's own picture too, from the same resolver as its image elements.
      imageHref: resolveImageHref,
      ...(resolvePhotoHref ? { photoHref: resolvePhotoHref } : {}),
      model: (pageId) => modelOfPage(tab, pageId),
    }),
});
