// Focus on an element (each product's docs/specs/008-canvas/canvas-and-palette.md): the view glides to fit it.
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { prefersReducedMotion } from '../../lib/motion-preference';
import { computeFitToScreen } from '../../lib/viewport';
import type { CanvasView } from './useCanvasView';

type Box = { x: number; y: number; width: number; height: number };

// How long a Focus glide takes.
const FIT_GLIDE_MS = 420;

/** `boundsOf` is the box round everything on the tab, null with nothing on it; the same function every render. */
export function useFocusGlide<E>(
  { canvasMainRef, setViewportOffset, setViewportZoom, viewportOffsetRef, zoomRef }: CanvasView,
  depsRef: RefObject<{ activeTab: { elements: E[] } }>,
  boundsOf: (elements: E[]) => Box | null,
) {
  // The running Focus glide's frame, so a new fit (or another glide) takes over from it.
  const glide = useRef<number | null>(null);
  const stopGlide = useCallback(() => {
    if (glide.current !== null) cancelAnimationFrame(glide.current);
    glide.current = null;
  }, []);
  // Gone with the canvas: no frame writes to the view after it.
  useEffect(() => stopGlide, [stopGlide]);
  // Glide to a view: the offset (canvas units, the viewport centre's point) eased in a straight line and the zoom
  // geometrically, so the view moves and scales at an even pace; at once under reduced motion. Anything else moving
  // the view meanwhile (a wheel, a pinch, a pan, another fit) takes over: the glide stops where it is.
  const glideTo = useCallback(
    (zoom: number, offset: { x: number; y: number }) => {
      stopGlide();
      if (prefersReducedMotion()) {
        setViewportZoom(zoom);
        setViewportOffset(offset);
        return;
      }
      const z0 = zoomRef.current;
      const o0 = viewportOffsetRef.current;
      const start = performance.now();
      let set = { zoom: z0, offset: o0 };
      const step = (now: number) => {
        const now0 = viewportOffsetRef.current;
        if (zoomRef.current !== set.zoom || now0.x !== set.offset.x || now0.y !== set.offset.y) {
          glide.current = null;
          return;
        }
        const t = Math.min(1, (now - start) / FIT_GLIDE_MS);
        const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
        set = {
          zoom: z0 * (zoom / z0) ** e,
          offset: { x: o0.x + (offset.x - o0.x) * e, y: o0.y + (offset.y - o0.y) * e },
        };
        setViewportZoom(set.zoom);
        setViewportOffset(set.offset);
        glide.current = t < 1 ? requestAnimationFrame(step) : null;
      };
      glide.current = requestAnimationFrame(step);
    },
    [stopGlide, setViewportOffset, setViewportZoom, zoomRef, viewportOffsetRef],
  );
  // Focus: glide to fit an element; pressed again while it is already fitted, glide out to fit everything on the
  // tab.
  const focusOn = useCallback(
    (bbox: { x: number; y: number; w: number; h: number }, maxZoom?: number) => {
      const node = canvasMainRef.current;
      if (!node || bbox.w <= 0 || bbox.h <= 0) return;
      const rect = { width: node.offsetWidth, height: node.offsetHeight };
      const fit = computeFitToScreen(
        rect,
        { x: bbox.x, y: bbox.y, width: bbox.w, height: bbox.h },
        maxZoom,
      );
      const there =
        Math.abs(zoomRef.current - fit.zoom) < 0.01 &&
        Math.abs(viewportOffsetRef.current.x - fit.offset.x) < 2 &&
        Math.abs(viewportOffsetRef.current.y - fit.offset.y) < 2;
      if (!there) return glideTo(fit.zoom, fit.offset);
      const { activeTab } = depsRef.current;
      const all = boundsOf(activeTab.elements);
      if (!all) return;
      const whole = computeFitToScreen(rect, all);
      glideTo(whole.zoom, whole.offset);
    },
    [boundsOf, canvasMainRef, depsRef, glideTo, zoomRef, viewportOffsetRef],
  );
  return { focusOn, stopGlide };
}
