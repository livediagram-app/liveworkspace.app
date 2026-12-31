// The pages Pages mode draws on the canvas (docs/specs/007-editor/pages-mode.md "The pages"): the shared model's
// (@liveworkspace/design-model/page) over this product's kinds of page and their sizes.
import { parsePageSides, type PageSides } from '@liveworkspace/model-core/page-fit';
import {
  pageLabelOf,
  pagesReader,
  sheetPageOf,
  wireframePageOf,
  withPagesFor,
  type LaidOut,
  type Page as SharedPage,
  type PagedTab,
  type StoredPage,
} from '@liveworkspace/design-model/page';
import {
  PHOTO_DEFAULT_HEIGHT,
  PHOTO_DEFAULT_WIDTH,
  PHOTO_SHEET_MAX,
} from '@livedesign/photo-engine';
import {
  DEFAULT_WIREFRAME_DEVICE,
  WIREFRAME_DEVICES,
  type WireframeDeviceId,
  type WireframeFrameLook,
} from '@liveworkspace/design-model/wireframe-device';
import {
  LOGO_PAGE_SIZE_IDS,
  PHOTO_PAGE_SIZE_IDS,
  UNCHOSEN_PAGE_SIZE_IDS,
  WIREFRAME_PAGE_SIZE_IDS,
  pageHasOrientation,
  pageSizeLabel,
  type PageSizeId,
} from './page-sizes';
import { layOutPages } from './page-layout';
import type { Tab } from './tab-type';

export * from '@liveworkspace/design-model/page';
export {
  A4_LONG_SIDE,
  A4_SHORT_SIDE,
  MAX_PAGES,
  PAGE_GAP,
} from '@liveworkspace/design-model/page-sizes';
export {
  LOGO_SAFE_FRACTION,
  LOGO_SIDE,
  PAGE_ORIENTATIONS,
  PAGE_SIZES,
  PAGE_SIZE_IDS,
  pageDimensions,
  pageHasOrientation,
  pageSizeLabel,
} from './page-sizes';
export type { PageSizeId } from './page-sizes';
export { layOutPages, pageAt, pageFitBox, pageMargin, rowAnchorOf, rowPageAt } from './page-layout';

/** The sizes a page of this kind offers in its panel: a logo page only the artboard, a wireframe
 *  page its device, a photo page its picture's size, a page not chosen yet its sheet. */
export function pageSizesFor(kind: PageKind | null): readonly PageSizeId[] {
  if (kind === 'logo') return LOGO_PAGE_SIZE_IDS;
  if (kind === 'wireframe') return WIREFRAME_PAGE_SIZE_IDS;
  if (kind === 'photo') return PHOTO_PAGE_SIZE_IDS;
  return UNCHOSEN_PAGE_SIZE_IDS;
}

/** The size tiles a page's panel shows: its kind's sizes (pageSizesFor), Fit to Content first on
 *  a page already in it. */
export function pageSizeChoices(
  page: Pick<Page, 'kind' | 'size' | 'orientation'>,
): readonly PageSizeId[] {
  const current = page.size ?? 'a4';
  let sizes = pageSizesFor(pageKindOf(page));
  // A page already in a size its kind no longer offers keeps that tile until it moves off it.
  if (current !== 'fit' && !sizes.includes(current)) sizes = [...sizes, current];
  return current === 'fit' ? ['fit', ...sizes] : sizes;
}

// What a page is for, fixed once chosen (docs/specs/007-editor/pages-mode.md "Page kinds"): a
// logo's artboard, a wireframe's device (docs/specs/007-editor/wireframe-pages.md), or a photo to
// edit (docs/specs/031-photo/photo-pages.md), or a 3D model to print (docs/specs/032-model/model-pages.md).
export type PageKind = 'logo' | 'wireframe' | 'photo' | 'model';

/** A page: a logo page is always the `logo` size and never patterned; a photo page is the `photo` size with its sheet's
 *  sides in `fit`, never painted (its picture is `Tab.photos[id]`); a model page is never painted. */
export type Page = SharedPage<PageKind, PageSizeId>;
export type LaidOutPage = LaidOut<Page>;

function storedPage(stored: StoredPage): Page {
  const { id, background, name, marks, raw } = stored;
  // A logo page is the artboard, never patterned nor pictured (docs/specs/007-editor/logo-pages.md).
  if (raw.kind === 'logo') {
    const fill = background?.fill?.kind === 'image' ? undefined : background?.fill;
    return {
      id,
      orientation: 'portrait',
      size: 'logo',
      ...(fill ? { background: { fill } } : {}),
      ...(name ? { name } : {}),
      kind: 'logo',
      ...marks,
    };
  }
  if (raw.kind === 'wireframe') return wireframePageOf(stored);
  // A photo page is its picture's size, never painted (docs/specs/031-photo/photo-pages.md "A
  // photo page"): a stored one without valid sides is read as the default photo's sheet.
  if (raw.kind === 'photo') {
    const fit =
      parsePageSides(raw.fit, clampPhotoSide) ??
      photoSheetSides(PHOTO_DEFAULT_WIDTH, PHOTO_DEFAULT_HEIGHT);
    return {
      id,
      orientation: fit.width >= fit.height ? 'landscape' : 'portrait',
      size: 'photo',
      fit,
      ...(name ? { name } : {}),
      kind: 'photo',
      ...marks,
    };
  }
  // A model page is its viewport, never painted (docs/specs/032-model/model-pages.md "A model page").
  if (raw.kind === 'model') return newModelPage(id, name, marks);
  return sheetPageOf(stored);
}

/** The tab's pages, in order (pagesReader). */
export const pagesOf = pagesReader<Page>(storedPage);

/** The page's kind: a logo, a wireframe, a photo or a model page, or null for one whose kind is not
 *  chosen yet. */
export function pageKindOf(page: Pick<Page, 'kind'>): PageKind | null {
  return page.kind === 'logo' ||
    page.kind === 'wireframe' ||
    page.kind === 'photo' ||
    page.kind === 'model'
    ? page.kind
    : null;
}

/** The tab's kind (docs/specs/007-editor/pages-mode.md "One kind a tab"): its first page's, so a
 *  logo tab holds only logo pages; null while the first page is blank (its kind not chosen), when no
 *  page of a kind may be added. A page added is of this kind. Reads the first page only. */
export function tabPageKind(pages: readonly Pick<Page, 'kind'>[]): PageKind | null {
  return pages[0] ? pageKindOf(pages[0]) : null;
}

/** The kinds a tab holds one page of (docs/specs/032-model/model-pages.md "One model a tab"): a model tab is its one
 *  model, filling the editor; another model is another tab. */
export const ONE_PAGE_KINDS: ReadonlySet<PageKind> = new Set<PageKind>(['model']);

/** The page the + adds another like: the last of the tab's kind (the last page, unless a tab
 *  stored before one kind a tab mixes kinds), or undefined on a tab with no kind yet, or of a kind that holds one
 *  page (ONE_PAGE_KINDS). */
export function lastPageOfTabKind<P extends Pick<Page, 'kind'>>(
  pages: readonly P[],
): P | undefined {
  const kind = tabPageKind(pages);
  if (!kind || ONE_PAGE_KINDS.has(kind)) return undefined;
  for (let i = pages.length - 1; i >= 0; i--) if (pageKindOf(pages[i]!) === kind) return pages[i];
  return undefined;
}

// A photo page's side is its picture's, however small: the least a Fit to Content page has stretched a small photo.
const clampPhotoSide = (n: number): number => Math.min(PHOTO_SHEET_MAX, Math.max(1, Math.round(n)));

/** A photo page's sheet on the canvas for a picture of `width` x `height` px: the picture's shape,
 *  its longer side at most PHOTO_SHEET_MAX canvas px (never scaled up), whole px, at least 1. */
export function photoSheetSides(width: number, height: number): PageSides {
  const scale = Math.min(1, PHOTO_SHEET_MAX / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** A new photo page (docs/specs/031-photo/photo-pages.md "Making a photo page"), its sheet the
 *  picture's shape. */
export function newPhotoPage(
  id: string,
  width = PHOTO_DEFAULT_WIDTH,
  height = PHOTO_DEFAULT_HEIGHT,
): Page {
  const fit = photoSheetSides(width, height);
  return {
    id,
    orientation: fit.width >= fit.height ? 'landscape' : 'portrait',
    size: 'photo',
    fit,
    kind: 'photo',
  };
}

/** A new wireframe page (docs/specs/007-editor/wireframe-pages.md "Choosing the device"): the
 *  device as it is held (upright, the iPhone Duo opened landscape), its frame Dark unless given, its system bars shown, on plain paper. */
export function newWireframePage(
  id: string,
  device: WireframeDeviceId = DEFAULT_WIREFRAME_DEVICE,
  frameLook?: WireframeFrameLook,
): Page {
  return {
    id,
    // A device held landscape by default (the iPhone Duo opened) starts turned.
    orientation: WIREFRAME_DEVICES[device].landscape ? 'landscape' : 'portrait',
    size: 'device',
    kind: 'wireframe',
    device,
    ...(frameLook && frameLook !== 'theme' ? { frameLook } : {}),
  };
}

/** A new model page (docs/specs/032-model/model-pages.md "A model page"): its landscape viewport, never
 *  painted. */
export function newModelPage(
  id: string,
  name?: string,
  lock: Pick<Page, 'locked' | 'startedBlank'> = {},
): Page {
  return {
    id,
    orientation: 'landscape',
    size: 'model',
    ...(name ? { name } : {}),
    kind: 'model',
    ...lock,
  };
}

/** A new logo page (docs/specs/007-editor/logo-pages.md "A logo page"): the 1024 artboard on
 *  plain paper. */
export function newLogoPage(id: string): Page {
  return { id, orientation: 'portrait', size: 'logo', kind: 'logo' };
}

/** The label above a page ("Page 2 · A4 · Landscape", "Badge · 1024 x 1024 · Logo"). */
export function pageLabel(
  page: Pick<Page, 'orientation' | 'size' | 'name' | 'kind' | 'device'>,
  index: number,
  count: number,
  // A photo page's picture size, which its label names in place of a paper size.
  photoSize?: { width: number; height: number },
  // A model page's plate, which its label names in place of a size (docs/specs/032-model/model-pages.md).
  modelPlate?: { width: number; depth: number },
): string {
  const kind = pageKindOf(page);
  return pageLabelOf(page, index, count, {
    size:
      page.kind === 'photo' && photoSize
        ? `${photoSize.width} x ${photoSize.height}`
        : page.kind === 'model' && modelPlate
          ? `${modelPlate.width} x ${modelPlate.depth} mm`
          : pageSizeLabel(page),
    turns: pageHasOrientation(page),
    kind: kind && PAGE_KIND_LABEL[kind],
  });
}

const PAGE_KIND_LABEL: Record<PageKind, string> = {
  logo: 'Logo',
  wireframe: 'Wireframe',
  photo: 'Photo',
  model: '3D Model',
};

/** A new page's id: never one a page has had before, so anything that named a deleted page never finds a new page
 *  under its old id. Random, checked against the tab's pages. */
export function nextPageId(pages: readonly Page[]): string {
  const taken = new Set(pages.map((p) => p.id));
  let id: string;
  do id = `page-${crypto.randomUUID().slice(0, 8)}`;
  while (taken.has(id));
  return id;
}

const withPagesMoved = withPagesFor<Page>({ pagesOf, layOutPages });

/** The tab with its pages replaced by `next`, every element moving with its page (withPagesFor), without the photos and
 *  models of pages it no longer has. */
export function withPages<T extends Pick<Tab, 'elements'>>(
  tab: T & PagedTab,
  nextPages: readonly Page[],
): T & { pages: Page[] } {
  const next = withPagesMoved<T>(tab, nextPages);
  return withPageKeyedKept(withPageKeyedKept(next, next.pages, 'photos'), next.pages, 'models');
}

/** The tab without the photos or models of pages it no longer has (docs/specs/031-photo/photo-store.md "What is
 *  stored where", docs/specs/032-model/model-pages.md). Same tab back when every one's page is still there. */
function withPageKeyedKept<T extends object>(
  tab: T,
  pages: readonly Page[],
  field: 'photos' | 'models',
): T {
  const byPage = (tab as Record<string, unknown>)[field];
  if (!byPage || typeof byPage !== 'object') return tab;
  const ids = new Set(pages.map((p) => p.id));
  const keys = Object.keys(byPage);
  if (keys.every((k) => ids.has(k))) return tab;
  const kept = Object.fromEntries(
    Object.entries(byPage as Record<string, unknown>).filter(([k]) => ids.has(k)),
  );
  const out = { ...tab } as Record<string, unknown>;
  if (Object.keys(kept).length > 0) out[field] = kept;
  else delete out[field];
  return out as T;
}
