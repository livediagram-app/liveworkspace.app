// The page sizes and orientations Pages mode offers (docs/specs/007-editor/pages-mode.md "The pages"): A4, the
// device and Fit to Content, and a page's dimensions and size label from them. Re-exported from ./page.
import {
  DEFAULT_WIREFRAME_DEVICE,
  WIREFRAME_DEVICES,
  deviceGeometry,
  type WireframeDeviceId,
} from './wireframe-device';
import type { Page } from './page';

export type PageOrientation = 'portrait' | 'landscape';

export const PAGE_ORIENTATIONS: readonly PageOrientation[] = ['portrait', 'landscape'];

// A4 is 210 x 297 mm; at the CSS 96 px per inch that is 793.7 x 1122.5, rounded to whole pixels.
export const A4_SHORT_SIDE = 794;
export const A4_LONG_SIDE = 1123;

// The space between two pages in the row, in canvas px.
export const PAGE_GAP = 96;

// The most pages a tab holds (docs/specs/007-editor/pages-mode.md "Page actions"): room for a Bulk Create run of 500
// pages after its template (docs/specs/007-editor/bulk-create.md), and a wireframe flow's every screen beside it.
export const MAX_PAGES = 600;

// A page's format (docs/specs/007-editor/pages-mode.md "Sizes"): its short and long side.
// A4 is the sheet of a page whose kind is not chosen yet; a wireframe page is its device.
export type PageSizeId = 'a4' | 'device' | 'fit';

export const PAGE_SIZES: Readonly<
  Record<
    PageSizeId,
    {
      short: number;
      long: number;
      portrait: string;
      landscape: string;
      // A wireframe page's device: its sides are the device's frame (`Page.device`); short and long
      // here are only what a page in it without one is read as (the iPhone).
      deviceOnly?: true;
      // Fit to Content: its sides are the page's own (`Page.fit`); short and long here
      // are only what a page in it without them is read as (A4).
      fitOnly?: true;
    }
  >
> = {
  a4: { short: A4_SHORT_SIDE, long: A4_LONG_SIDE, portrait: 'A4', landscape: 'A4' },
  device: {
    short: 423,
    long: 876,
    portrait: 'Device',
    landscape: 'Device',
    deviceOnly: true,
  },
  fit: {
    short: A4_SHORT_SIDE,
    long: A4_LONG_SIDE,
    portrait: 'Fit to Content',
    landscape: 'Fit to Content',
    fitOnly: true,
  },
};

export const PAGE_SIZE_IDS = Object.keys(PAGE_SIZES) as PageSizeId[];

// A wireframe page's one size is its device (docs/specs/007-editor/wireframe-pages.md).
export const WIREFRAME_PAGE_SIZE_IDS: readonly PageSizeId[] = ['device'];
// A page not chosen yet is a plain sheet until it is.
export const UNCHOSEN_PAGE_SIZE_IDS: readonly PageSizeId[] = ['a4'];

/** Whether `v` names a page size this build knows. */
export function isPageSizeId(v: unknown): v is PageSizeId {
  return typeof v === 'string' && v in PAGE_SIZES;
}

// What a page is painted with (docs/specs/007-editor/pages-mode.md "Backgrounds"): a fill
// (absent is the paper: a colour, a gradient or a picture, "Image backgrounds") and a pattern over it. The colours,
// patterns and motions live in @liveworkspace/page-background, which a form's cover shares; re-exported here.
export function pageDimensions(
  page: Pick<Page, 'orientation' | 'size' | 'fit'> & { device?: WireframeDeviceId },
): {
  width: number;
  height: number;
} {
  if (page.size === 'fit' && page.fit) return { width: page.fit.width, height: page.fit.height };
  if (page.size === 'device') {
    const g = deviceGeometry(
      page.device ?? DEFAULT_WIREFRAME_DEVICE,
      page.orientation === 'landscape',
    );
    return { width: g.width, height: g.height };
  }
  const { short, long } = PAGE_SIZES[page.size ?? 'a4'];
  return page.orientation === 'portrait'
    ? { width: short, height: long }
    : { width: long, height: short };
}

/** Whether a page has an orientation to choose (Fit to Content has none, its content sets its shape; a wireframe
 *  page while its device turns). */
export function pageHasOrientation(
  page: Pick<Page, 'size'> & { device?: WireframeDeviceId },
): boolean {
  if (page.size === 'device')
    return WIREFRAME_DEVICES[page.device ?? DEFAULT_WIREFRAME_DEVICE].turns;
  const { short, long, fitOnly } = PAGE_SIZES[page.size ?? 'a4'];
  return short !== long && !fitOnly;
}

/** The size's name as this page shows it ("A4", a wireframe page's "iPhone"). */
export function pageSizeLabel(
  page: Pick<Page, 'orientation' | 'size'> & { device?: WireframeDeviceId },
): string {
  if (page.size === 'device')
    return WIREFRAME_DEVICES[page.device ?? DEFAULT_WIREFRAME_DEVICE].label;
  return PAGE_SIZES[page.size ?? 'a4'][page.orientation];
}

/** The label above a page: its name, or "Page n" once there are several, then its size, where it
 *  has one its orientation, and its kind where it has one the size does not name ("Page 2 · A4 ·
 *  Landscape", "Home · Browser · Wireframe"). */
