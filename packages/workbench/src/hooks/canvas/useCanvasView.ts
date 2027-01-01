// The view of a canvas (pan offset, zoom) and the element it is drawn in, held once for every editor's
// useEditorViewport, with the reads and moves they all make of it. Each is a hook over the same view, so an editor
// takes the ones it has: a site has no added element to reveal, a Space no Focus glide.
import { use, useCallback, useRef, useState, type RefObject } from 'react';
import { browser } from 'react-dom';
import {
  DESKTOP_DEFAULT_ZOOM,
  FIT_SAFETY,
  MIN_FIT_ZOOM,
  MOBILE_DEFAULT_ZOOM,
  OVERVIEW_ZOOM_BREAKPOINT_PX,
  VIEW_MARGIN_BOTTOM,
  VIEW_MARGIN_SIDE,
  VIEW_MARGIN_TOP,
} from '../../lib/editor-viewport-defaults';
import {
  computeFitToScreen,
  computeViewportCanvasRect,
  computeViewportCenter,
} from '../../lib/viewport';
import { glideViewport } from '../../lib/viewport-glide';
import { createViewportStore, type ViewportStore } from '../../lib/viewport-store';
import { KEYBOARD_MARGIN_PX } from './useKeyboardAvoidance';

export type CanvasView = {
  // The view (pan offset in canvas-coords, zoom multiplier; 1 = 100%), held in a store so a pan or a
  // zoom renders the canvas, not the editor (docs/specs/008-canvas/blueprints/viewport-store.md).
  viewport: ViewportStore;
  setViewportOffset: ViewportStore['setOffset'];
  setViewportZoom: ViewportStore['setZoom'];
  // The zoom now, for the pointer-move handlers that invert it without re-attaching when it changes.
  zoomRef: RefObject<number>;
  // The view's offset now, for a move that starts from wherever the view is (a glide).
  viewportOffsetRef: RefObject<{ x: number; y: number }>;
  // Wrapper element the canvas renders into. Its bounding-client rect is the source of truth for "where is the
  // viewport in screen space?" and every helper here reads through it.
  canvasMainRef: RefObject<HTMLElement | null>;
};

/** The store an editor's canvas opens with: further out on a phone. */
export const openingViewportStore = (): ViewportStore =>
  createViewportStore(
    window.innerWidth <= OVERVIEW_ZOOM_BREAKPOINT_PX ? MOBILE_DEFAULT_ZOOM : DESKTOP_DEFAULT_ZOOM,
  );

/** Makes the view, once. `createStore` is read on the first render only. */
export function useCanvasView(createStore: () => ViewportStore = openingViewportStore): CanvasView {
  // In the browser only (docs/specs/003-system-architecture/react-state-and-effects.md "Rendering in the browser
  // only"): the editor never renders at build time, and this says so where the address is read.
  use(browser());
  const [viewport] = useState(createStore);
  // The view now, as read-only refs, for the readers that hold one (the drag hook, the glides).
  const [{ zoomRef, viewportOffsetRef }] = useState(() => ({
    zoomRef: {
      get current() {
        return viewport.get().zoom;
      },
    } as RefObject<number>,
    viewportOffsetRef: {
      get current() {
        return viewport.get().offset;
      },
    } as RefObject<{ x: number; y: number }>,
  }));
  const canvasMainRef = useRef<HTMLElement>(null);
  return {
    viewport,
    setViewportOffset: viewport.setOffset,
    setViewportZoom: viewport.setZoom,
    zoomRef,
    viewportOffsetRef,
    canvasMainRef,
  };
}

/** Where the canvas is looking now, in canvas coords. */
export function useCanvasViewReaders({ viewport, canvasMainRef }: CanvasView) {
  // The middle of the viewport, used as the drop point for "add a shape from the palette".
  const getViewportCenter = useCallback(() => {
    const rect = canvasMainRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return computeViewportCenter(rect, viewport.get().offset);
  }, [canvasMainRef, viewport]);

  // The rectangle on screen now; null before the canvas mounts. A paste whose usual spot is off-screen lands in the
  // middle of it.
  const getViewportCanvasRect = useCallback(() => {
    const rect = canvasMainRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    const { offset, zoom } = viewport.get();
    return computeViewportCanvasRect(rect, offset, zoom);
  }, [canvasMainRef, viewport]);

  return { getViewportCenter, getViewportCanvasRect };
}

/** The part of the canvas a reveal keeps an element within, in screen px. */
export type RevealBand = { left: number; top: number; right: number; bottom: number };

export type RevealOptions = {
  // Always centre the bounds in the band, instead of the smallest pan that shows them: a deep link or a walkthrough
  // lands its element mid-screen.
  center?: boolean;
  // Widens the side band (screen px) to clear the floating panels, for reveals that should land in the open canvas.
  // Capped at a quarter of the canvas so a narrow window still has a band to reveal into.
  sideMargin?: number;
  // The part of the band to use, where something is laid over the rest of it.
  narrow?: (band: RevealBand) => RevealBand;
};

export type ScrollIntoView = (
  bx: number,
  by: number,
  bw: number,
  bh: number,
  opts?: RevealOptions,
) => void;

export function useScrollIntoView({
  canvasMainRef,
  setViewportOffset,
  setViewportZoom,
  viewportOffsetRef,
  zoomRef,
}: CanvasView): ScrollIntoView {
  // Smoothly bring an element (plus toolbar room) fully on-screen. If it
  // already fits the visible band, just pan the minimum to pull any
  // off-screen edge in. If it's too big to fit at the current zoom, zoom
  // OUT (never in) just enough that the WHOLE element shows, then centre
  // it. No-op if nothing needs to move. `center: true` skips the minimal-pan shortcut and
  // always centres the bounds in the band.
  return useCallback(
    (bx: number, by: number, bw: number, bh: number, opts?: RevealOptions) => {
      const rect = canvasMainRef.current?.getBoundingClientRect();
      if (!rect) return;
      const z0 = zoomRef.current;
      const off0 = viewportOffsetRef.current;
      const side = Math.min(opts?.sideMargin ?? VIEW_MARGIN_SIDE, rect.width / 4);
      // Visible band (screen px) we keep the element within.
      // A phone's on-screen keyboard covers the canvas without resizing it: it shrinks the visual
      // viewport only, so the band ends above it (its own margin, as useKeyboardAvoidance keeps).
      // Writing that grows past the keyboard's top was revealed into the strip behind it.
      const vv = window.visualViewport;
      const seenTop = vv ? vv.offsetTop : -Infinity;
      const seenBottom = vv ? vv.offsetTop + vv.height : Infinity;
      const band = {
        left: rect.left + side,
        top: Math.max(rect.top, seenTop) + VIEW_MARGIN_TOP,
        right: rect.right - side,
        bottom: Math.min(rect.bottom - VIEW_MARGIN_BOTTOM, seenBottom - KEYBOARD_MARGIN_PX),
      };
      const {
        left: visLeft,
        top: visTop,
        right: visRight,
        bottom: visBottom,
      } = opts?.narrow ? opts.narrow(band) : band;
      const visW = Math.max(1, visRight - visLeft);
      const visH = Math.max(1, visBottom - visTop);

      // Zoom out to fit only when the element overflows the band at z0.
      const overflows = bw * z0 > visW || bh * z0 > visH;
      const z1 = overflows
        ? Math.max(MIN_FIT_ZOOM, Math.min(z0, Math.min(visW / bw, visH / bh) * FIT_SAFETY))
        : z0;

      // Canvas transform is `scale(z) translate(o)` with the scale centred
      // on the wrapper (`origin-center`, see Canvas.tsx), so a canvas point
      // p renders at screen x = rect.left + z*(p + off) + (W/2)*(1 - z). The
      // last term is 0 at z = 1 (desktop) but ~70-130px at the 0.6 mobile
      // zoom, so it MUST be included or the pan lands in the wrong place.
      // screenX / screenY map a canvas coord to screen px at a given zoom.
      const screenX = (cx: number, offX: number, z: number) =>
        rect.left + z * (cx + offX) + (rect.width / 2) * (1 - z);
      const screenY = (cy: number, offY: number, z: number) =>
        rect.top + z * (cy + offY) + (rect.height / 2) * (1 - z);

      let target: { x: number; y: number };
      if (z1 === z0 && !opts?.center) {
        // Fits at the current zoom: minimal pan to pull any off-screen edge
        // in. The centre-origin term is constant, so it cancels in the delta
        // (target = off + dxs/z) but is required for the off-screen test.
        const sl = screenX(bx, off0.x, z0);
        const st = screenY(by, off0.y, z0);
        const sr = sl + z0 * bw;
        const sb = st + z0 * bh;
        let dxs = 0;
        let dys = 0;
        if (sl < visLeft) dxs = visLeft - sl;
        else if (sr > visRight) dxs = visRight - sr;
        if (st < visTop) dys = visTop - st;
        else if (sb > visBottom) dys = visBottom - sb;
        if (dxs === 0 && dys === 0) return;
        target = { x: off0.x + dxs / z0, y: off0.y + dys / z0 };
      } else {
        // Zoomed to fit, or centring requested: centre the element in the
        // band so all of it shows. Invert screenX/screenY at z1 for the band
        // centre → the offset that puts the element centre there.
        const ecx = bx + bw / 2;
        const ecy = by + bh / 2;
        const bcx = (visLeft + visRight) / 2;
        const bcy = (visTop + visBottom) / 2;
        target = {
          x: (bcx - rect.left - (rect.width / 2) * (1 - z1)) / z1 - ecx,
          y: (bcy - rect.top - (rect.height / 2) * (1 - z1)) / z1 - ecy,
        };
        // Already centred (sub-pixel) and no zoom change: skip the animation.
        if (z1 === z0 && Math.abs(target.x - off0.x) < 0.5 && Math.abs(target.y - off0.y) < 0.5)
          return;
      }

      glideViewport(
        { zoom: z0, offset: off0 },
        { zoom: z1, offset: target },
        { zoom: setViewportZoom, offset: setViewportOffset },
      );
    },
    [canvasMainRef, setViewportOffset, setViewportZoom, viewportOffsetRef, zoomRef],
  );
}

export type FitToBounds = (
  bbox: { x: number; y: number; w: number; h: number },
  opts?: { maxZoom?: number; padding?: number },
) => void;

/** Frames an arbitrary rectangle. `onFit` runs as it does, for a glide still on its way to stop; a stable function. */
export function useFitToBounds(
  { canvasMainRef, setViewportOffset, setViewportZoom }: CanvasView,
  onFit?: () => void,
): FitToBounds {
  // Frame an ARBITRARY rectangle rather than the tab. Same maths as fitToScreen, which is the
  // special case "fit everything on this tab".
  return useCallback(
    (
      bbox: { x: number; y: number; w: number; h: number },
      opts?: { maxZoom?: number; padding?: number },
    ) => {
      const node = canvasMainRef.current;
      if (!node || bbox.w <= 0 || bbox.h <= 0) return;
      // offsetWidth/Height, NOT getBoundingClientRect: the latter reports the
      // TRANSFORMED box, so a surface mid-animation would fit to a shrunken
      // viewport. The layout size is what the box will actually occupy.
      const rect = { width: node.offsetWidth, height: node.offsetHeight };
      const { zoom, offset } = computeFitToScreen(
        rect,
        { x: bbox.x, y: bbox.y, width: bbox.w, height: bbox.h },
        opts?.maxZoom,
        opts?.padding,
      );
      onFit?.();
      setViewportZoom(zoom);
      setViewportOffset(offset);
    },
    [canvasMainRef, onFit, setViewportOffset, setViewportZoom],
  );
}

/** Centres a canvas point at our own zoom, and says whether it already is (docs/specs/012-collaboration/bring-focus.md).
 *  `viewIsCentredOn` is the rule the presser's side asks of everyone else's published viewport. */
export function useCentredView(
  { canvasMainRef, setViewportOffset, viewportOffsetRef, zoomRef }: CanvasView,
  viewIsCentredOn: (
    view: {
      size: { width: number; height: number };
      pan: { x: number; y: number };
      zoom: number;
    },
    at: { x: number; y: number },
  ) => boolean,
) {
  // Centre a canvas point at the zoom we already have (docs/specs/012-collaboration/bring-focus.md). Only
  // the pan moves: the presser's zoom on somebody else's screen size shows a
  // different amount of canvas, so copying it left the element too big or too
  // small to read, and the zoom somebody chose for their own screen is theirs.
  const centreOn = useCallback(
    (at: { x: number; y: number }) => {
      const node = canvasMainRef.current;
      if (!node) return;
      // offsetWidth/Height rather than the transformed rect, for the reason
      // useFitToBounds gives.
      const rect = { width: node.offsetWidth, height: node.offsetHeight };
      // The offset is in CANVAS units, not screen ones: the zoom is applied
      // separately about the viewport's own centre, which is why
      // computeFitToScreen's offset has no zoom factor in it either. Multiplying
      // by the zoom here put everyone in the top-left corner of the canvas.
      setViewportOffset({ x: rect.width / 2 - at.x, y: rect.height / 2 - at.y });
    },
    [canvasMainRef, setViewportOffset],
  );

  // The inverse question: is this view ALREADY the one centreOn would give?
  // Bring Focus asks it before putting an invitation on screen, so a second
  // press re-asks the people who said no without pestering the ones who came
  // (docs/specs/012-collaboration/bring-focus.md).
  // The rule itself is shared with the presser's side of the press, which asks
  // the same thing of everyone else's published viewport.
  const isCentredOn = useCallback(
    (at: { x: number; y: number }) => {
      const node = canvasMainRef.current;
      if (!node) return false;
      return viewIsCentredOn(
        {
          size: { width: node.offsetWidth, height: node.offsetHeight },
          pan: viewportOffsetRef.current,
          zoom: zoomRef.current,
        },
        at,
      );
    },
    [canvasMainRef, viewIsCentredOn, viewportOffsetRef, zoomRef],
  );
  return { centreOn, isCentredOn };
}
