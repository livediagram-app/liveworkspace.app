'use client';

import { createCanvasPanAndMarquee } from '@liveworkspace/workbench/hooks/canvas/useCanvasPanAndMarquee';
import { pointerToCanvas } from '@/lib/canvas';

// Pan and held Space (docs/specs/008-canvas/canvas-and-palette.md), shared by the editors. A site has nothing to sweep
// up, so a sweep lets go of the selection as a plain press does.
export const useCanvasPanAndMarquee = createCanvasPanAndMarquee<never>({
  sweptBounds: () => () => null,
  pointerToCanvas,
  landsZoomEase: true,
});
