// Viewport state for the canvas: pan offset, zoom level and the wrapper ref every measurement reads through, with the
// moves that aim it: the opening view, an arbitrary rectangle, and a place brought into view.

import {
  createViewportStore,
  type ViewportStore,
} from '@liveworkspace/workbench/lib/viewport-store';
import { use, useCallback, useRef, useState } from 'react';
import { browser } from 'react-dom';
import { computeFitToScreen } from '@liveworkspace/workbench/lib/viewport';
import { KEYBOARD_MARGIN_PX } from '@liveworkspace/workbench/hooks/canvas/useKeyboardAvoidance';
import { glideViewport } from '@liveworkspace/workbench/lib/viewport-glide';
import {
  OVERVIEW_ZOOM_BREAKPOINT_PX,
  MOBILE_DEFAULT_ZOOM,
  DESKTOP_DEFAULT_ZOOM,
  VIEW_MARGIN_TOP,
  VIEW_MARGIN_BOTTOM,
  VIEW_MARGIN_SIDE,
  FIT_SAFETY,
  MIN_FIT_ZOOM,
} from '@liveworkspace/workbench/lib/editor-viewport-defaults';

type EditorViewportApi = {
  // The view (pan offset in canvas-coords, zoom multiplier; 1 = 100%), held in a store so a pan or a
  // zoom renders the canvas, not the editor (docs/specs/008-canvas/blueprints/viewport-store.md).
  viewport: ViewportStore;
  setViewportOffset: ViewportStore['setOffset'];
  setViewportZoom: ViewportStore['setZoom'];
  // Same value as `viewportZoom` but mirrored into a ref, for handlers
  // that read the zoom without re-attaching every time it changes.
  zoomRef: React.RefObject<number>;
  // Wrapper element the canvas renders into. Its bounding-client
  // rect is the source of truth for "where is the viewport in
  // screen space?" and every helper here reads through it.
  canvasMainRef: React.RefObject<HTMLElement | null>;
  // Back to the opening view: the origin at 100%. A site frames its page row itself (site-view.ts).
  fitToScreen: () => void;
  // Frame an ARBITRARY rectangle (following someone's view frames what they see), rather than the
  // whole tab.
  fitToBounds: (
    bbox: { x: number; y: number; w: number; h: number },
    opts?: { maxZoom?: number; padding?: number },
  ) => void;
  // Pan (and zoom out if needed) until the given canvas-coord bounds
  // are fully on screen. Used by the mobile add-element reveal and the
  // keyboard traversal's focus-follows-selection (docs/specs/004-interface-design/canvas-accessibility.md). With
  // `center: true` it always centres the bounds in the visible band
  // instead of the minimal edge-pull pan; a collab deep link
  // (useCollabDeepLink) uses that so the element it opens lands mid-screen.
  scrollIntoView: (
    bx: number,
    by: number,
    bw: number,
    bh: number,
    // `sideMargin` (screen px) widens the side band to clear the floating
    // panels, for reveals that should land in the open canvas. Capped at a quarter of the
    // canvas so a narrow window still has a band to reveal into.
    opts?: { center?: boolean; sideMargin?: number },
  ) => void;
};

export function useEditorViewport(): EditorViewportApi {
  // In the browser only (docs/specs/003-system-architecture/react-state-and-effects.md "Rendering in the browser
  // only"): the editor never renders at build time, and this says so where the address is read.
  use(browser());
  const [viewport] = useState(() =>
    createViewportStore(
      window.innerWidth <= OVERVIEW_ZOOM_BREAKPOINT_PX ? MOBILE_DEFAULT_ZOOM : DESKTOP_DEFAULT_ZOOM,
    ),
  );
  const { setZoom: setViewportZoom, setOffset: setViewportOffset } = viewport;
  // The view now, as read-only refs, for the readers that hold one (the drag hook, the glides).
  const [{ zoomRef, viewportOffsetRef }] = useState(() => ({
    zoomRef: {
      get current() {
        return viewport.get().zoom;
      },
    } as React.RefObject<number>,
    viewportOffsetRef: {
      get current() {
        return viewport.get().offset;
      },
    } as React.RefObject<{ x: number; y: number }>,
  }));
  const canvasMainRef = useRef<HTMLElement>(null);
  // Smoothly bring an element (plus toolbar room) fully on-screen. If it
  // already fits the visible band, just pan the minimum to pull any
  // off-screen edge in. If it's too big to fit at the current zoom, zoom
  // OUT (never in) just enough that the WHOLE element shows, then centre
  // it. No-op if nothing needs to move. `center: true` skips the minimal-pan shortcut and
  // always centres the bounds in the band.
  const scrollIntoView = useCallback(
    (
      bx: number,
      by: number,
      bw: number,
      bh: number,
      opts?: { center?: boolean; sideMargin?: number },
    ) => {
      const rect = canvasMainRef.current?.getBoundingClientRect();
      if (!rect) return;
      const z0 = zoomRef.current;
      const off0 = viewportOffsetRef.current;
      const side = Math.min(opts?.sideMargin ?? VIEW_MARGIN_SIDE, rect.width / 4);
      // Visible band (screen px) we keep the element within.
      const visLeft = rect.left + side;
      const visRight = rect.right - side;
      // A phone's on-screen keyboard covers the canvas without resizing it: it shrinks the visual
      // viewport only, so the band ends above it (its own margin, as useKeyboardAvoidance keeps).
      // Writing that grows past the keyboard's top was revealed into the strip behind it.
      const vv = window.visualViewport;
      const seenTop = vv ? vv.offsetTop : -Infinity;
      const seenBottom = vv ? vv.offsetTop + vv.height : Infinity;
      const visTop = Math.max(rect.top, seenTop) + VIEW_MARGIN_TOP;
      const visBottom = Math.min(rect.bottom - VIEW_MARGIN_BOTTOM, seenBottom - KEYBOARD_MARGIN_PX);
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
    [setViewportOffset, setViewportZoom, viewportOffsetRef, zoomRef],
  );

  const fitToScreen = useCallback(() => {
    if (!canvasMainRef.current) return;
    setViewportZoom(1);
    setViewportOffset({ x: 0, y: 0 });
  }, [setViewportOffset, setViewportZoom]);
  // Frame an ARBITRARY rectangle rather than the tab. Same maths as fitToScreen, which is the
  // special case "fit everything on this tab".
  const fitToBounds = useCallback(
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
      setViewportZoom(zoom);
      setViewportOffset(offset);
    },
    [setViewportOffset, setViewportZoom],
  );

  return {
    viewport,
    setViewportOffset,
    setViewportZoom,
    zoomRef,
    canvasMainRef,
    fitToScreen,
    fitToBounds,
    scrollIntoView,
  };
}
