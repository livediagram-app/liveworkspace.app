'use client';

import {
  drawnBounds,
  elementIndexFor,
  isBoxed,
  isRetiredArrow,
  retiredArrowBounds,
  type Element,
} from '@livehuddle/document';
import { createCanvasPanAndMarquee } from '@liveworkspace/workbench/hooks/canvas/useCanvasPanAndMarquee';
import { pointerToCanvas } from '@/lib/canvas';
import { screenToPlan } from '@/lib/space-3d/space-3d-turn';

// Pan, the marquee and held Space (docs/specs/008-canvas/canvas-and-palette.md), shared by the editors and bound to
// this one's elements. In the tilted 3D view a pan follows the floor (3d-view.md).
export const useCanvasPanAndMarquee = createCanvasPanAndMarquee<Element>({
  sweptBounds: (elements) => {
    const byId = elementIndexFor(elements);
    return (el) =>
      isRetiredArrow(el) ? retiredArrowBounds(el, byId) : isBoxed(el) ? drawnBounds(el) : null;
  },
  pointerToCanvas,
  panMove: screenToPlan,
  landsZoomEase: true,
});
