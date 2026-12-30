// The pages a site's tab may still hold from the fork (docs/specs/007-editor/pages-mode.md "The pages"): the shared
// model's (@liveworkspace/design-model/page) over the one kind of page livesites has, and what reads them.
import {
  SHEET_SIZES,
  createPageInk,
  createPageThemeFollow,
  createTabTheme,
  createTextGround,
  layOutPagesBy,
  pageLabelOf,
  pagesReader,
  sheetDimensions,
  sheetHasOrientation,
  sheetPageOf,
  sheetSizeLabel,
  withPagesFor,
  wireframePageOf,
  type LaidOut,
  type Page as SharedPage,
} from '@liveworkspace/design-model';
import type { Element } from './element-types';
import type { Tab } from './tab-type';

export type PageSizeId = 'a4' | 'device' | 'fit';
export const PAGE_SIZES = SHEET_SIZES;
export {
  sheetDimensions as pageDimensions,
  sheetHasOrientation as pageHasOrientation,
  sheetSizeLabel as pageSizeLabel,
};

// What a page is for, fixed once chosen (docs/specs/007-editor/pages-mode.md "Page kinds"): in livesites every page
// of a site is a wireframe page, a screen drawn on its device (docs/specs/007-editor/wireframe-pages.md). Logo, photo
// and 3D model pages stay in livedesign (docs/specs/002-project-scope/not-in-livesites.md); a stored page of one of
// those kinds reads as a page not chosen yet.
export type PageKind = 'wireframe';
export type Page = SharedPage<PageKind, PageSizeId>;
export type LaidOutPage = LaidOut<Page>;

export const pagesOf = pagesReader<Page>((stored) =>
  stored.raw.kind === 'wireframe' ? wireframePageOf(stored) : sheetPageOf(stored),
);
export const layOutPages = layOutPagesBy<Page>(sheetDimensions);
export const withPages = withPagesFor<Page>({ pagesOf, layOutPages });

/** The page's kind: a wireframe page, or null for one whose kind is not chosen yet. */
export function pageKindOf(page: Pick<Page, 'kind'>): PageKind | null {
  return page.kind === 'wireframe' ? page.kind : null;
}

/** The label above a page ("Page 2 · A4 · Landscape", "Home · Browser · Wireframe"). */
export function pageLabel(
  page: Pick<Page, 'orientation' | 'size' | 'name' | 'kind' | 'device'>,
  index: number,
  count: number,
): string {
  return pageLabelOf(page, index, count, {
    size: sheetSizeLabel(page),
    turns: sheetHasOrientation(page),
    kind: pageKindOf(page) && 'Wireframe',
  });
}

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
