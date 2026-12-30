// The shared model bound as a product binds it, for the tests: the sheets every product has, one kind of page (a
// wireframe), and a link to a design.
import {
  createLinkMigration,
  createLiveTabGraft,
  createPageInk,
  createPageThemeFollow,
  createPagesRender,
  createStoredTabMigration,
  createSvgRender,
  createTabTheme,
  createTextGround,
  layOutPagesBy,
  pageExportFrame,
  pageLabelOf,
  pagesReader,
  sheetDimensions,
  sheetHasOrientation,
  sheetPageOf,
  sheetSizeLabel,
  tabWireframeFrameTheme,
  withPagesFor,
  wireframePageOf,
  type LaidOut,
  type Page as SharedPage,
  type RenderElementsOptions,
  type SheetSizeId,
} from '../index';
import type { Element } from '../element-union';
import type { Tab as SharedTab } from '../tab-type';

export type Page = SharedPage<'wireframe', SheetSizeId>;
export type LaidOutPage = LaidOut<Page>;
export type Tab = SharedTab<Element, Page>;

export const pagesOf = pagesReader<Page>((stored) =>
  stored.raw.kind === 'wireframe' ? wireframePageOf(stored) : sheetPageOf(stored),
);
export const layOutPages = layOutPagesBy<Page>(sheetDimensions);
export const withPages = withPagesFor<Page>({ pagesOf, layOutPages });
export const pageKindOf = (page: Pick<Page, 'kind'>) => page.kind ?? null;
export const pageLabel = (
  page: Pick<Page, 'orientation' | 'size' | 'name' | 'kind' | 'device'>,
  index: number,
  count: number,
): string =>
  pageLabelOf(page, index, count, {
    size: sheetSizeLabel(page),
    turns: sheetHasOrientation(page),
    kind: page.kind ? 'Wireframe' : null,
  });
export { sheetDimensions as pageDimensions, sheetHasOrientation as pageHasOrientation };

export const { pagesInkFor, pageInkFor, withPageInkFor } = createPageInk<Element, Page>({
  pagesOf,
  layOutPages,
});
export const textGroundOf = createTextGround<Page>({ pagesOf, layOutPages });
export const withPageBackgroundsFollowingTheme = createPageThemeFollow<Tab, Page>({
  pagesOf,
  withPages,
  pagesInkFor,
});
export const tabWithTheme = createTabTheme<Tab>(withPageBackgroundsFollowingTheme);

export const graftLiveTabState = createLiveTabGraft();
export const { upgradeLegacyLinks, downgradeLinks } = createLinkMigration('design', 'designId');
export const { migrateStoredTab, migrateIncomingTab } = createStoredTabMigration({
  upgradeLegacyLinks,
});

export const renderElementsToSvg = createSvgRender();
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
      imageHref: opts.resolveImageHref,
    }),
});
