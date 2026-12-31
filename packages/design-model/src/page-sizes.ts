// The sheets every pages product has (docs/specs/007-editor/pages-mode.md "The pages"): A4, a wireframe page's device
// and Fit to Content, and a page's dimensions and size label from them. A product with more sizes adds its own beside
// these.
import type { PageSides } from '@liveworkspace/model-core/page-fit';
import {
  DEFAULT_WIREFRAME_DEVICE,
  WIREFRAME_DEVICES,
  deviceGeometry,
  type WireframeDeviceId,
} from './wireframe-device';

export type PageOrientation = 'portrait' | 'landscape';

// A4 is 210 x 297 mm; at the CSS 96 px per inch that is 793.7 x 1122.5, rounded to whole pixels.
export const A4_SHORT_SIDE = 794;
export const A4_LONG_SIDE = 1123;

// The space between two pages in the row, in canvas px.
export const PAGE_GAP = 96;

// The most pages a tab holds (docs/specs/007-editor/pages-mode.md "Page actions"): room for a Bulk Create run of 500
// pages after its template, and a wireframe flow's every screen beside it.
export const MAX_PAGES = 600;

/** The sizes every product's pages have. A4 is the sheet of a page whose kind is not chosen yet. */
export type SheetSizeId = 'a4' | 'device' | 'fit';

/** A size's sides, and its name each way up. */
export type SheetSize = { short: number; long: number; portrait: string; landscape: string };

export const SHEET_SIZES: Readonly<
  Record<
    SheetSizeId,
    SheetSize & {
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

type Sized<S extends string> = {
  orientation: PageOrientation;
  size?: S;
  fit?: PageSides;
  device?: WireframeDeviceId;
};

/** A sheet's sides, the long one upright in portrait. A square is the same either way. */
export function sheetSides(
  { short, long }: Pick<SheetSize, 'short' | 'long'>,
  orientation: PageOrientation,
): { width: number; height: number } {
  return orientation === 'portrait'
    ? { width: short, height: long }
    : { width: long, height: short };
}

/** A page's width and height in canvas px: its size's sides, its own where it is Fit to Content, its device's frame. */
export function sheetDimensions(page: Sized<SheetSizeId>): { width: number; height: number } {
  if (page.size === 'fit' && page.fit) return { width: page.fit.width, height: page.fit.height };
  if (page.size === 'device') {
    const g = deviceGeometry(
      page.device ?? DEFAULT_WIREFRAME_DEVICE,
      page.orientation === 'landscape',
    );
    return { width: g.width, height: g.height };
  }
  return sheetSides(SHEET_SIZES[page.size ?? 'a4'], page.orientation);
}

/** Whether a page has an orientation to choose: not Fit to Content, and a wireframe page while its device turns. */
export function sheetHasOrientation(page: Pick<Sized<SheetSizeId>, 'size' | 'device'>): boolean {
  if (page.size === 'device')
    return WIREFRAME_DEVICES[page.device ?? DEFAULT_WIREFRAME_DEVICE].turns;
  const { short, long, fitOnly } = SHEET_SIZES[page.size ?? 'a4'];
  return short !== long && !fitOnly;
}

/** The size's name as this page shows it ("A4", a wireframe page's "iPhone"). */
export function sheetSizeLabel(page: Omit<Sized<SheetSizeId>, 'fit'>): string {
  if (page.size === 'device')
    return WIREFRAME_DEVICES[page.device ?? DEFAULT_WIREFRAME_DEVICE].label;
  return SHEET_SIZES[page.size ?? 'a4'][page.orientation];
}
