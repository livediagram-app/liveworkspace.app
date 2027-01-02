import type { DragEvent as ReactDragEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useRef } from 'react';
import { isAnimatedPattern } from '@livesites/design';
import { AnimatedCanvasBackground } from '@liveworkspace/workbench/components/canvas/AnimatedCanvasBackground';
import { CanvasLiveRegion } from '@liveworkspace/workbench/components/canvas/CanvasLiveRegion';
import { TabLoadOverlay } from '@liveworkspace/workbench/components/canvas/TabLoadOverlay';
import { LongPressRing } from '@liveworkspace/workbench/components/primitives/LongPressRing';
import { withStableEventProps } from '@liveworkspace/workbench/components/primitives/withStableEventProps';
import {
  useCanvasSurfaceGestures,
  type CanvasSurfaceGestureOptions,
} from '@liveworkspace/workbench/hooks/canvas/useCanvasSurfaceGestures';
import { useFocusCanvasOnMount } from '@liveworkspace/workbench/hooks/canvas/useFocusCanvasOnMount';
import { useNoCanvasTextSelection } from '@liveworkspace/workbench/hooks/canvas/useNoCanvasTextSelection';
import { useObservedSize } from '@liveworkspace/workbench/hooks/canvas/useObservedSize';
import {
  useViewportOf,
  useViewportStore,
} from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { useZoomControls } from '@liveworkspace/workbench/hooks/canvas/useZoomControls';
import type { View } from '@liveworkspace/workbench/lib/viewport-store';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import { CanvasChrome } from '@/components/canvas/CanvasChrome';
import { useCanvasPanAndMarquee } from '@/hooks/canvas/useCanvasPanAndMarquee';
import { useDockPopovers } from '@/hooks/canvas/useDockPopovers';
import { useDoubleTapZoom } from '@/hooks/canvas/useDoubleTapZoom';
import { tabBackgroundStyle, worldPatternOrigin } from '@/lib/canvas-backgrounds';
import { pointerToCanvas } from '@/lib/canvas';
import { canvasCursorClass } from '@/lib/canvas-chrome';
import { CanvasWorldLayer } from './CanvasWorldLayer';

// A press inside a portal (a menu from a sheet that lives under <main> in the React tree) reaches the canvas's bubble
// handler through React's tree, not the DOM's. It is not the canvas's: focusing the canvas pulled focus out of the
// menu, which closed it before its item's click.
const SURFACE_OPTIONS: CanvasSurfaceGestureOptions = { ignorePortalPresses: true };

// The canvas boundary (docs/specs/008-canvas/canvas-performance.md "The canvas re-renders only for what it
// shows"): memoised, its `on…` props stable, so an editor render that changes nothing it shows stops here.
export const Canvas = withStableEventProps(CanvasView);

// The canvas is what shows the view (docs/specs/008-canvas/blueprints/viewport-store.md "Inside the
// canvas"): CanvasView subscribes to it; what it renders takes the view only where it shows it.
const wholeView = (v: View) => v;

function CanvasView(props: CanvasProps) {
  const {
    tabBackgroundPattern,
    tabBackgroundColor,
    tabBackgroundOpacity,
    tabBackgroundPatternScale,
    tabBackgroundAnimationSpeed,
    tabPatternColor,
    mainRef,
    isPinchingRef,
    setViewportOffset,
    setViewportZoom,
    canvasTool,
    onCanvasPointerMove,
    onDeselect,
    tabLoadState,
    onRetryTabLoad,
  } = props;
  const { zoom: viewportZoom, offset: viewportOffset } = useViewportOf(wholeView);
  const viewportStore = useViewportStore();
  const wrapperRef = useRef<HTMLDivElement>(null);
  // The canvas's size, for the pattern's zoom centre (worldPatternOrigin).
  const mainSize = useObservedSize(mainRef) ?? { width: 0, height: 0 };
  // No text selection starts on the canvas (docs/specs/008-canvas/canvas-performance.md "A press on the canvas
  // selects no text").
  useNoCanvasTextSelection(mainRef);
  // Focus the canvas on mount, so a paste works before the first click (useFocusCanvasOnMount).
  useFocusCanvasOnMount(mainRef);

  // Which panel is open as a popover off its button (the Explorer, Collaborate).
  const dock = useDockPopovers(mainRef);

  const { pan, setPan, marquee, marqueeStore, setMarquee, spaceHeldRef } = useCanvasPanAndMarquee({
    viewportZoom,
    setViewportOffset,
    onDeselect,
    isPinchingRef,
  });
  const {
    zoomIn: handleZoomIn,
    zoomOut: handleZoomOut,
    setZoomTo: handleSetZoom,
  } = useZoomControls(setViewportZoom, viewportStore);
  const zoomAtDoubleTap = useDoubleTapZoom(mainRef, viewportStore, props.activeTabId);
  const surface = useCanvasSurfaceGestures(
    {
      canvasTool,
      middleMousePan: props.settings?.middleMousePan !== false,
      viewportOffset,
      viewportZoom,
      mainRef,
      wrapperRef,
      spaceHeldRef,
      setPan,
      setMarquee,
      onDeselect,
      // A finger's double-tap zooms in on the spot; a mouse's double-click means nothing here.
      onCanvasDoubleClick: (x, y, byFinger) => {
        if (byFinger) zoomAtDoubleTap({ x, y });
      },
    },
    SURFACE_OPTIONS,
  );

  // The pointer's canvas position, for the cursor peers see.
  const onPointerMove = (e: ReactPointerEvent) => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect) return;
    const at = pointerToCanvas(e.clientX, e.clientY, rect, viewportZoom);
    onCanvasPointerMove(at.x, at.y);
  };

  // A picture is dropped into a section, never on the canvas: without this, a file that misses its place would open in
  // the page's stead.
  const refuseFile = (e: ReactDragEvent) => {
    if (e.defaultPrevented || !e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'none';
  };

  const cursorClass = canvasCursorClass({ pan: !!pan, marquee, canvasTool });

  return (
    <main
      ref={mainRef}
      // In the tab order (docs/specs/004-interface-design/canvas-accessibility.md). The role stays the main landmark
      // (not "application") because the floating panels render inside it and must keep normal SR navigation.
      tabIndex={0}
      aria-label="Canvas"
      data-region="canvas"
      data-canvas-a11y-root=""
      // The Tab Style colour ease scopes to the canvas (@liveworkspace/workbench/lib/tab-style-ease.ts).
      data-canvas-root=""
      onDragOver={refuseFile}
      onDrop={refuseFile}
      onPointerMove={onPointerMove}
      onPointerLeave={() => onCanvasPointerMove(null, null)}
      onPointerDownCapture={surface.onPointerDownCapture}
      onContextMenuCapture={surface.onContextMenuCapture}
      onContextMenu={surface.onContextMenu}
      onPointerUp={surface.onContextMenuPointerUp}
      onPointerDown={surface.onPointerDown}
      onDoubleClick={surface.onSurfaceDoubleClick}
      // focus-visible ring only: pointer focus stays outline-free, but a
      // keyboard user Tabbing to the canvas sees where they landed.
      // overflow-clip, not overflow-hidden: a hidden box still scrolls (a focus or a scrollIntoView past its edge),
      // and the corner chrome positioned in it rode up the screen by every scroll and stayed there. A clipped box
      // clips the same and can never scroll (docs/specs/008-canvas/canvas-and-palette.md).
      className={`relative flex-1 touch-none select-none overflow-clip outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-400/70 [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent] ${cursorClass}`}
      // In world space: the pattern pans and zooms with the pages (worldPatternOrigin), and thins at a far zoom
      // rather than crowding into a moiré.
      style={tabBackgroundStyle(
        tabBackgroundPattern,
        worldPatternOrigin(viewportOffset, viewportZoom, { w: mainSize.width, h: mainSize.height }),
        tabBackgroundColor,
        tabPatternColor,
        tabBackgroundOpacity,
        tabBackgroundPatternScale,
        viewportZoom,
      )}
    >
      {/* SR-only polite live region (docs/specs/004-interface-design/canvas-accessibility.md). */}
      <CanvasLiveRegion />
      {/* Animated backdrops (docs/specs/008-canvas/canvas-and-palette.md) paint as an ambient overlay behind the
          canvas content; the static patterns ride the <main> background above. */}
      {isAnimatedPattern(tabBackgroundPattern) ? (
        <AnimatedCanvasBackground
          variant={tabBackgroundPattern}
          color={tabPatternColor}
          scale={tabBackgroundPatternScale}
          speed={tabBackgroundAnimationSpeed}
          opacity={tabBackgroundOpacity}
        />
      ) : null}
      <CanvasWorldLayer
        wrapperRef={wrapperRef}
        onPointerDown={surface.onWrapperPointerDown}
        onDoubleClick={surface.onWrapperDoubleClick}
        cursorClass={cursorClass}
        viewportZoom={viewportZoom}
        viewportOffset={viewportOffset}
        canvasSize={mainSize}
        remoteCursors={props.remoteCursors}
      />
      <CanvasChrome
        {...props}
        {...dock}
        marquee={marqueeStore}
        handleZoomIn={handleZoomIn}
        handleZoomOut={handleZoomOut}
        handleSetZoom={handleSetZoom}
      />
      {/* Lazy per-tab load (docs/specs/006-site/per-tab-storage.md). After the chrome, z-[var(--z-overlay)], so it
          covers the canvas and the toolbar, blocking any edit that would overwrite an unfetched tab's content. */}
      {tabLoadState && tabLoadState !== 'ready' ? (
        <TabLoadOverlay state={tabLoadState} skeleton="page" onRetry={() => onRetryTabLoad?.()} />
      ) : null}
      {/* Touch press-and-hold ring at the finger. */}
      <LongPressRing point={surface.canvasLongPress.pressPoint} />
    </main>
  );
}
