// @vitest-environment jsdom
import { describePanAndMarquee } from '@liveworkspace/editor-suites/pan-marquee-suite';
import { useCanvasPanAndMarquee } from './useCanvasPanAndMarquee';

// The hook itself is tested with the workbench's.
describePanAndMarquee({
  useCanvasPanAndMarquee,
  sweeps: true,
  arrow: {
    id: 'a',
    type: 'arrow',
    from: { kind: 'free', x: 10, y: 40 },
    to: { kind: 'free', x: 50, y: 20 },
  },
  landsZoomEase: true,
});
