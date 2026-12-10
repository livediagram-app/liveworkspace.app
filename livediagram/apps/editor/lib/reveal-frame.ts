// A reveal clear of the open Draw with AI panel (docs/specs/024-agents/ai-drawing.md "Writing it"): the editor that
// asked frames what was written, as the changeset toast's Show does, but the panel the person asked in is still open
// over the canvas. The frame lands in the canvas left free of it: beside the panel on a wide screen, above the sheet
// on a phone. It reuses the Map's fit (fitClearOfPanel, docs/specs/008-canvas/minimap.md "Fit leaves the Map clear"),
// which picks whichever side keeps the content larger.

import {
  fitClearOfPanel,
  type FitInsets,
  type ScreenBox,
} from '@liveworkspace/workbench/lib/fit-clear-of-panel';
import {
  besideSideInsets,
  computeFitToScreen,
  FIT_TO_SCREEN_PADDING,
  type Offset,
} from '@liveworkspace/workbench/lib/viewport';

const NO_INSETS: FitInsets = { left: 0, right: 0, top: 0, bottom: 0 };

// What the Draw with AI tool renders inside its panel (components/ai-draw/AiDrawTool.tsx).
const AI_DRAW_TOOL_SELECTOR = '[data-ai-draw-tool]';
// What holds it: Tools' popover on a wide screen, its drawer on a phone (ChromeToolsMenu), or a floating panel.
const HOLDER_SELECTOR = '[data-anchored-popover], [data-phone-drawer], [data-floating-panel]';

type Size = { width: number; height: number };
type Rect = { x: number; y: number; width: number; height: number };

/** The frame for `bbox` (canvas coords) on a canvas of `size`, clear of `panel` (screen px from the canvas's
 *  top-left) when there is one. With no panel it is the plain fit. */
export function revealFrame(
  size: Size,
  bbox: Rect,
  panel: ScreenBox | null,
  opts?: { maxZoom?: number; padding?: number },
): { zoom: number; offset: Offset } {
  const padding = opts?.padding ?? FIT_TO_SCREEN_PADDING;
  const fitIn = (ins: FitInsets) =>
    besideSideInsets(
      computeFitToScreen(
        { width: size.width - ins.left - ins.right, height: size.height - ins.top - ins.bottom },
        bbox,
        opts?.maxZoom,
        padding,
      ),
      ins,
    );
  return fitClearOfPanel(size, bbox, panel, NO_INSETS, padding, fitIn);
}

/** The open Draw with AI panel's box relative to `canvas` (Tools' popover, or the phone's sheet, that holds the
 *  tool), or null while it is closed. */
export function aiDrawPanelBox(canvas: HTMLElement): ScreenBox | null {
  const panel = document
    .querySelector(AI_DRAW_TOOL_SELECTOR)
    ?.closest<HTMLElement>(HOLDER_SELECTOR);
  const box = panel?.getBoundingClientRect();
  if (!box || box.width === 0 || box.height === 0) return null;
  const at = canvas.getBoundingClientRect();
  return {
    left: box.left - at.left,
    right: box.right - at.left,
    top: box.top - at.top,
    bottom: box.bottom - at.top,
  };
}
