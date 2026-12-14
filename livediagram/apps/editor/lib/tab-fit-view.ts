// The view Fit to Screen lands on (docs/specs/008-canvas/canvas-and-palette.md "Zoom & pan"): everything the tab
// draws in view (boxes, line routes and their labels), clear of the Palette strip over the canvas's top, clear of the
// example tray under it while a template's examples stand (docs/specs/006-document/template-examples.md), and clear of
// the Map (docs/specs/008-canvas/minimap.md "Fit leaves the Map clear"). Shared by
// the Fit button (hooks/canvas/useEditorViewport) and a double-tap's fit back out to the whole tab
// (hooks/canvas/useDoubleTapZoom), so both land on the same view.

import {
  arrowLabelPass,
  contentBounds,
  hasUntouchedExamples,
  type ArrowLabelLayout,
  type Element,
} from '@livediagram/document';
import { publishedLabelPlate } from '@liveworkspace/workbench/lib/label-plates';
import {
  fitClearOfPanel,
  MAP_PANEL_SELECTOR,
  type FitInsets,
} from '@liveworkspace/workbench/lib/fit-clear-of-panel';
import {
  besideSideInsets,
  computeFitToScreen,
  FIT_TO_SCREEN_PADDING,
  FIT_TOOLBAR_GAP,
  fitSidePadding,
  topChromeInset,
} from '@liveworkspace/workbench/lib/viewport';
import type { ViewPose } from '@liveworkspace/workbench/lib/viewport-glide';

// No chrome beside the content to fit clear of.
const NO_INSETS: FitInsets = { left: 0, right: 0, top: 0, bottom: 0 };

// How far the example tray reaches below the Palette strip's bottom, in screen px, when it is not on screen yet to
// measure: its own height (a 32 px row of actions) and the gap it stands under the strip with, plus the fit's gap.
// A template's opening fit runs before the tray mounts, so the allowance stands in for it.
export const EXAMPLE_TRAY_ALLOWANCE_PX = 48;

// A tab with nothing on it: back to the origin at 100%.
const EMPTY_TAB_VIEW: ViewPose = { zoom: 1, offset: { x: 0, y: 0 } };

/** Null when the canvas cannot be measured. */
export function tabFitView(canvas: HTMLElement | null, elements: Element[]): ViewPose | null {
  const box = canvas?.getBoundingClientRect();
  if (!canvas || !box) return null;
  // Plain numbers: a DOMRect's fields are prototype getters, so spreading one (computeFitBelow does) loses them
  // and the zoom comes out NaN.
  const rect = { width: box.width, height: box.height, top: box.top, bottom: box.bottom };
  // Lines alone are content too: drawnBox frames their routes.
  if (elements.length === 0) return EMPTY_TAB_VIEW;
  const bbox = drawnBox(elements);
  const edge = fitPadding(rect);
  // The full margin above and below (clear of the Palette strip and the bottom chrome), a narrower one at a phone's
  // sides (fitSidePadding): the same as before on desktop.
  const padding = { x: fitSidePadding(rect.width, edge), y: edge };
  const fitIn = (ins: FitInsets) =>
    besideSideInsets(
      computeFitToScreen(
        {
          width: rect.width - ins.left - ins.right,
          height: rect.height - ins.top - ins.bottom,
        },
        bbox,
        undefined,
        padding,
      ),
      ins,
    );
  return fitClearOfPanel(
    { width: rect.width, height: rect.height },
    bbox,
    mapPanelBox(box),
    exampleTrayInsets(rect, elements, edge),
    padding,
    fitIn,
  );
}

/** The top inset that keeps a fit clear of the example tray (Clear Example Content, Keep It) while the tab holds a
 *  template's untouched examples: the tray's bottom when it is on screen, else the strip's bottom plus the tray's
 *  allowance, less the margin the fit already keeps. None when the tab holds no examples. */
export function exampleTrayInsets(
  canvas: { top: number },
  elements: readonly Element[],
  margin: number,
): FitInsets {
  if (!hasUntouchedExamples(elements)) return NO_INSETS;
  const tray = document.querySelector<HTMLElement>('[data-palette-tray]')?.getBoundingClientRect();
  const strip = document
    .querySelector<HTMLElement>('[data-toolbar-palette]:not(.hidden) [data-tour-id="palette"]')
    ?.getBoundingClientRect();
  const below =
    tray && tray.height > 0
      ? tray.bottom + FIT_TOOLBAR_GAP
      : strip && strip.height > 0
        ? strip.bottom + EXAMPLE_TRAY_ALLOWANCE_PX
        : canvas.top;
  const top = Math.max(0, Math.ceil((below - canvas.top - margin) / 2) * 2);
  return top > 0 ? { ...NO_INSETS, top } : NO_INSETS;
}

/** What the tab draws: its boxes, each line's route and its label plate, as an export frames them. A line that loops
 *  out past the boxes (an ER table's `parent_of` round its corner) or a label set beyond them stays in view. The
 *  plates are the canvas's own (label-plates.ts), so a fit adds only the routes; a tab the canvas has not laid out
 *  (or an arrow it drew as another object) has its labels laid out here, once per elements array. */
export function drawnBox(elements: Element[]): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const b = contentBounds(elements, { layouts: platesOf(elements), knockoutsOf: () => [] });
  return { x: b.x, y: b.y, width: b.w, height: b.h };
}

const laidOut = new WeakMap<Element[], ReadonlyMap<string, ArrowLabelLayout>>();

function platesOf(elements: Element[]): ReadonlyMap<string, ArrowLabelLayout> {
  const plates = new Map<string, ArrowLabelLayout>();
  for (const el of elements) {
    if (el.type !== 'arrow' || !el.label?.trim()) continue;
    const plate = publishedLabelPlate(el);
    if (plate === undefined) return laidOutOnce(elements);
    if (plate) plates.set(el.id, plate);
  }
  return plates;
}

function laidOutOnce(elements: Element[]): ReadonlyMap<string, ArrowLabelLayout> {
  let layouts = laidOut.get(elements);
  if (!layouts) laidOut.set(elements, (layouts = arrowLabelPass(elements).layouts));
  return layouts;
}

/** The margin a fit keeps on every side of the canvas: the Fit to Screen padding, or the Palette strip's depth. */
export function fitPadding(canvas: { top: number; bottom: number }): number {
  // Fit clear of the Palette strip laid over the canvas's top, so nothing lands under it.
  const strip = document
    .querySelector<HTMLElement>('[data-toolbar-palette]:not(.hidden) [data-tour-id="palette"]')
    ?.getBoundingClientRect();
  const inset = topChromeInset(canvas, strip && strip.width > 0 ? strip : null);
  // Padded by the strip's depth on every side, not centred below it: the content stays centred (as before the
  // strip was considered) and clears both the strip and the bottom chrome of the same depth.
  return Math.max(FIT_TO_SCREEN_PADDING, inset);
}

// The Map panel's box relative to the canvas, or null while it is not showing.
function mapPanelBox(canvas: { left: number; top: number }) {
  const panel = document.querySelector<HTMLElement>(MAP_PANEL_SELECTOR)?.getBoundingClientRect();
  if (!panel || panel.width === 0) return null;
  return {
    left: panel.left - canvas.left,
    right: panel.right - canvas.left,
    top: panel.top - canvas.top,
    bottom: panel.bottom - canvas.top,
  };
}
