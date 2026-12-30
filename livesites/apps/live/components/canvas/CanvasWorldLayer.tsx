import type { PointerEventHandler, MouseEventHandler, RefObject } from 'react';
import { identityVars } from '@livesites/ui';
import { RemoteCursors } from '@liveworkspace/workbench/components/canvas/RemoteCursor';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import { SiteCanvas } from '@/components/site/SiteCanvas';

// The canvas's world layer: the wrapper the view transforms (pan and zoom), with the site's pages and the peers'
// cursors in canvas coordinates inside it. Canvas keeps the screen-space surface around it and the gestures that
// drive both.
export function CanvasWorldLayer({
  wrapperRef,
  onPointerDown,
  onDoubleClick,
  cursorClass,
  viewportZoom,
  viewportOffset,
  remoteCursors,
}: Pick<CanvasProps, 'remoteCursors'> & {
  wrapperRef: RefObject<HTMLDivElement | null>;
  onPointerDown: PointerEventHandler;
  onDoubleClick: MouseEventHandler;
  cursorClass: string;
  viewportZoom: number;
  viewportOffset: { x: number; y: number };
}) {
  return (
    <div
      ref={wrapperRef}
      // The pages, as against the chrome over them (walkthroughs, @liveworkspace/walkthrough bridge).
      data-canvas-content=""
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      className={`absolute inset-0 origin-center touch-none ${cursorClass}`}
      style={{
        // Translate is in canvas-coords (applied first); scale is centred
        // on the wrapper so zooming keeps the viewport centre stable.
        transform: `scale(${viewportZoom}) translate(${viewportOffset.x}px, ${viewportOffset.y}px)`,
      }}
    >
      {/* The site's pages at the chosen device (docs/specs/004-interface-design/site-editor.md "The canvas"); nothing
          on a tab with no site. */}
      <SiteCanvas zoom={viewportZoom} />
      <RemoteCursors cursors={remoteCursors} paint={identityVars} />
    </div>
  );
}
