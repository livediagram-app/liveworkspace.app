// @vitest-environment jsdom
import { describePanAndMarquee } from '@liveworkspace/editor-suites/pan-marquee-suite';
import { useCanvasPanAndMarquee } from './useCanvasPanAndMarquee';

// The hook itself is tested with the workbench's.
describePanAndMarquee({
  useCanvasPanAndMarquee,
  sweeps: true,
  landsZoomEase: true,
});
