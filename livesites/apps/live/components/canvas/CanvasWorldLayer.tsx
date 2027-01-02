import { useState, type PointerEventHandler, type MouseEventHandler, type RefObject } from 'react';
import { identityVars } from '@livesites/ui';
import { RemoteCursors } from '@liveworkspace/workbench/components/canvas/RemoteCursor';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import { DeviceStage } from '@/components/site/device/DeviceStage';
import { SiteCanvas } from '@/components/site/SiteCanvas';

// The canvas's world: the wrapper the view transforms (pan and zoom), with the site's page in canvas coordinates
// inside it; the device held over it, which doesn't pan (DeviceStage); and a second layer the view transforms the
// same way, for what must stand over the device: the page's pins and toolbars (SiteCanvas puts them there) and the
// peers' cursors. Canvas keeps the screen-space surface around it and the gestures that drive both.
export function CanvasWorldLayer({
  wrapperRef,
  onPointerDown,
  onDoubleClick,
  cursorClass,
  viewportZoom,
  viewportOffset,
  canvasSize,
  remoteCursors,
}: Pick<CanvasProps, 'remoteCursors'> & {
  wrapperRef: RefObject<HTMLDivElement | null>;
  onPointerDown: PointerEventHandler;
  onDoubleClick: MouseEventHandler;
  cursorClass: string;
  viewportZoom: number;
  viewportOffset: { x: number; y: number };
  /** The canvas's own size, which the device is held by. */
  canvasSize: { width: number; height: number };
}) {
  const [over, setOver] = useState<HTMLDivElement | null>(null);
  // Translate is in canvas-coords (applied first); scale is centred on the wrapper so zooming keeps the viewport
  // centre stable.
  const transform = `scale(${viewportZoom}) translate(${viewportOffset.x}px, ${viewportOffset.y}px)`;
  return (
    <>
      <div
        ref={wrapperRef}
        // The pages, as against the chrome over them (walkthroughs, @liveworkspace/walkthrough bridge).
        data-canvas-content=""
        onPointerDown={onPointerDown}
        onDoubleClick={onDoubleClick}
        className={`absolute inset-0 origin-center touch-none ${cursorClass}`}
        style={{ transform }}
      >
        {/* The site's pages at the chosen device (docs/specs/004-interface-design/site-editor.md "The canvas"); nothing
          on a tab with no site. */}
        <SiteCanvas zoom={viewportZoom} over={over} />
      </div>
      <DeviceStage zoom={viewportZoom} offset={viewportOffset} canvas={canvasSize} />
      <div
        data-canvas-content=""
        data-canvas-over=""
        className="pointer-events-none absolute inset-0 origin-center"
        style={{ transform }}
      >
        <div ref={setOver} />
        <RemoteCursors cursors={remoteCursors} paint={identityVars} />
      </div>
    </>
  );
}
