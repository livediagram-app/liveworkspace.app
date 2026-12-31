'use client';

import {
  buildElementIndex,
  drawnBounds,
  endpointPosition,
  isBoxed,
  type Element,
} from '@liveknowledge/document';
import {
  createCanvasPanAndMarquee,
  segmentBounds,
} from '@liveworkspace/workbench/hooks/canvas/useCanvasPanAndMarquee';
import { pointerToCanvas } from '@liveworkspace/document-editor/lib/canvas';

// Pan, the marquee and held Space (docs/specs/008-canvas/canvas-and-palette.md), shared by the editors and bound to
// this one's elements.
export const useCanvasPanAndMarquee = createCanvasPanAndMarquee<Element>({
  sweptBounds: (elements) => {
    const byId = buildElementIndex(elements);
    return (el) =>
      el.type === 'arrow'
        ? segmentBounds(endpointPosition(el.from, byId), endpointPosition(el.to, byId))
        : isBoxed(el)
          ? drawnBounds(el)
          : null;
  },
  pointerToCanvas,
  landsZoomEase: false,
});
