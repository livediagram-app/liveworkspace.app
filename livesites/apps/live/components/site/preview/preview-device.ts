// What the Preview draws for the device chosen in its bar (docs/specs/004-interface-design/site-editor.md "Preview"):
// a device's width, centred, while the window holds it; else the whole window, whose own layout is the one shown, so
// the bar never says Desktop over a page drawn at a phone's width.
import { BREAKPOINT_WIDTHS, type Breakpoint } from '@livesites/design/site';
import { breakpointOfWidth } from '../devices';

/** The frame's width for `chosen` in a window `windowWidth` wide (null: the whole window) and the device whose layout
 *  that width is drawn at. A window not measured yet (0) holds every device. */
export function previewView(
  chosen: Breakpoint,
  windowWidth: number,
): { width: number | null; shown: Breakpoint } {
  const wanted = chosen === 'desktop' ? null : BREAKPOINT_WIDTHS[chosen];
  if (windowWidth <= 0) return { width: wanted, shown: chosen };
  const width = wanted !== null && wanted < windowWidth ? wanted : null;
  return { width, shown: breakpointOfWidth(width ?? windowWidth) };
}

/** Whether the window can show `device`'s layout: a device it cannot is not offered. */
export const previewOffers = (device: Breakpoint, windowWidth: number): boolean =>
  previewView(device, windowWidth).shown === device;
