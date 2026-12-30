// The page sizes Pages mode offers (docs/specs/007-editor/pages-mode.md "The pages"): the shared model's sheets, and the
// logo, photo and 3D model sizes, and a page's dimensions and size label from them. Re-exported from ./page.
import {
  SHEET_SIZES,
  sheetDimensions,
  sheetHasOrientation,
  sheetSides,
  sheetSizeLabel,
  type PageOrientation,
  type SheetSize,
} from '@liveworkspace/design-model/page-sizes';
import type { Page } from './page';

export const PAGE_ORIENTATIONS: readonly PageOrientation[] = ['portrait', 'landscape'];

// A page's format (docs/specs/007-editor/pages-mode.md "Sizes"): its short and long side.
// A4 is the sheet of a page whose kind is not chosen yet; a logo page is the artboard, a wireframe
// page its device, a photo page its picture's size.
export type PageSizeId = 'a4' | 'logo' | 'device' | 'photo' | 'model' | 'fit';
type OwnSizeId = 'logo' | 'photo' | 'model';

// A logo page's artboard (docs/specs/007-editor/logo-pages.md "A logo page"): the common
// app-icon master, square.
export const LOGO_SIDE = 1024;

// A logo page's margin, its safe area, as a share of its side (docs/specs/007-editor/logo-pages.md).
export const LOGO_SAFE_FRACTION = 0.1;

const OWN_SIZES: Readonly<Record<OwnSizeId, SheetSize>> = {
  logo: {
    short: LOGO_SIDE,
    long: LOGO_SIDE,
    portrait: '1024 x 1024',
    landscape: '1024 x 1024',
  },
  // A photo page's own size: its sides are the page's (`Page.fit`), its picture's shape.
  photo: { short: 1080, long: 1920, portrait: 'Photo', landscape: 'Photo' },
  // A model page's viewport (docs/specs/032-model/model-pages.md "A model page"): always landscape.
  model: { short: 1000, long: 1600, portrait: '3D Model', landscape: '3D Model' },
};

export const PAGE_SIZES: Readonly<Record<PageSizeId, SheetSize>> = {
  a4: SHEET_SIZES.a4,
  logo: OWN_SIZES.logo,
  device: SHEET_SIZES.device,
  photo: OWN_SIZES.photo,
  model: OWN_SIZES.model,
  fit: SHEET_SIZES.fit,
};

export const PAGE_SIZE_IDS = Object.keys(PAGE_SIZES) as PageSizeId[];

// The one size a logo page takes (docs/specs/007-editor/logo-pages.md "A logo page").
export const LOGO_PAGE_SIZE_IDS: readonly PageSizeId[] = ['logo'];
// A wireframe page's one size is its device (docs/specs/007-editor/wireframe-pages.md).
export const WIREFRAME_PAGE_SIZE_IDS: readonly PageSizeId[] = ['device'];
// A photo page is its picture's size (docs/specs/031-photo/photo-pages.md "A photo page").
export const PHOTO_PAGE_SIZE_IDS: readonly PageSizeId[] = ['photo'];
// A page not chosen yet is a plain sheet until it is.
export const UNCHOSEN_PAGE_SIZE_IDS: readonly PageSizeId[] = ['a4'];

const isOwnSize = (size: PageSizeId | undefined): size is OwnSizeId =>
  size !== undefined && size in OWN_SIZES;

/** A page's width and height in canvas px. */
export function pageDimensions(page: Pick<Page, 'orientation' | 'size' | 'fit' | 'device'>): {
  width: number;
  height: number;
} {
  const { size, ...sheet } = page;
  if (!isOwnSize(size)) return sheetDimensions({ ...sheet, size });
  if (size === 'photo' && page.fit) return { width: page.fit.width, height: page.fit.height };
  return sheetSides(OWN_SIZES[size], page.orientation);
}

/** Whether a page has an orientation to choose: a sheet's, never a logo's square artboard, a photo page, whose picture
 *  sets its shape, or a model page. */
export function pageHasOrientation(page: Pick<Page, 'size' | 'device'>): boolean {
  const { size, device } = page;
  return !isOwnSize(size) && sheetHasOrientation({ size, device });
}

/** The size's name as this page shows it ("A4", "1024 x 1024", a wireframe page's "iPhone"). */
export function pageSizeLabel(page: Pick<Page, 'orientation' | 'size' | 'device'>): string {
  const { size, ...sheet } = page;
  return isOwnSize(size) ? OWN_SIZES[size][page.orientation] : sheetSizeLabel({ ...sheet, size });
}
