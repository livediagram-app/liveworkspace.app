// The canvas surface's own style (docs/specs/008-canvas/canvas-and-palette.md): the paper the hollow
// arrowheads fill with, the sticky notes' peel, the tab's pattern in world space and the cursor a pending
// draw or the path tool shows. Pure: Canvas hands it what it read this render.
import type { CSSProperties } from 'react';
import { tabBackgroundStyle, worldPatternOrigin } from '@/lib/canvas-backgrounds';
import { drawIntentCursor } from '@/lib/draw-mode';
import type { CanvasProps } from '@/components/canvas/Canvas.types';

// The surround's pattern at a far zoom (docs/specs/008-canvas/canvas-and-palette.md "Canvas"): scaled with the zoom,
// the grid's 24px pitch fell to 2.4px at 10% and drew a dense moiré. Each time the on-screen pitch would fall under
// half its size, every other dot drops out (the tile doubles in world space, so the dots that stay are the same
// dots, still under the same elements): the pattern thins as the canvas zooms out and never crowds.
export const PATTERN_MIN_SCALE = 0.5;
export function surroundPatternScale(patternScale: number, zoom: number): number {
  let s = patternScale * zoom;
  if (!(s > 0)) return patternScale;
  while (s < PATTERN_MIN_SCALE) s *= 2;
  return s;
}

export function canvasMainStyle({
  tabBackgroundPattern,
  tabBackgroundColor,
  tabPatternColor,
  tabBackgroundOpacity,
  tabBackgroundPatternScale,
  stickyPeel,
  viewportOffset,
  viewportZoom,
  mainSize,
  pendingDraw,
  pathCursor,
}: Pick<
  CanvasProps,
  | 'tabBackgroundPattern'
  | 'tabBackgroundColor'
  | 'tabPatternColor'
  | 'tabBackgroundOpacity'
  | 'tabBackgroundPatternScale'
  | 'pendingDraw'
> & {
  stickyPeel: Readonly<Record<string, string>>;
  viewportOffset: { x: number; y: number };
  viewportZoom: number;
  mainSize: { width: number; height: number };
  pathCursor: string | null | undefined;
}): CSSProperties {
  return {
    // The paper hollow arrowheads fill with (arrow-defs.tsx).
    ['--lvd-canvas-paper' as string]: tabBackgroundColor,
    // The sticky notes' paper peel, as a picture (sticky-peel-image.ts).
    ...stickyPeel,
    // In world space: the pattern pans and zooms with the elements, so
    // they stay on the same dots at any zoom (worldPatternOrigin).
    ...tabBackgroundStyle(
      tabBackgroundPattern,
      worldPatternOrigin(viewportOffset, viewportZoom, {
        w: mainSize.width,
        h: mainSize.height,
      }),
      tabBackgroundColor,
      tabPatternColor,
      tabBackgroundOpacity,
      surroundPatternScale(tabBackgroundPatternScale, viewportZoom),
    ),
    // Mirror the inner-wrapper cursor on <main>. The inner div is
    // `absolute inset-0` but its CSS transform scales it (zoom),
    // so when zoom is below 1 the hit area shrinks and the
    // surrounding "letterbox" gap falls through to <main>. Without
    // setting cursor here too, the user would see the OS default
    // arrow in that gap while a draw-to-size intent is pending.
    ...(pendingDraw ? { cursor: drawIntentCursor(pendingDraw) } : null),
    ...(pathCursor ? { cursor: pathCursor } : null),
  };
}
