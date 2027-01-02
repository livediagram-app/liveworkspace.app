'use client';

// A picture's zoom and pan as its viewer holds them (liveworkspace/docs/specs/006-media/image-viewer.md "Zoom and pan"):
// kept for the picture shown, so moving to another starts at fit, and held inside the stage as the stage changes.
import { useState } from 'react';
import { FIT, clampPan, fitSize, stepScale, zoomAbout, type Size, type View } from './zoom';

export type ZoomView = {
  /** The view as drawn. */
  view: View;
  setView: (next: View) => void;
  /** One step in or out about the stage's centre. */
  zoom: (dir: 1 | -1) => void;
  fit: () => void;
  /** The picture's own size, once it has loaded. */
  natural: Size | null;
  setNatural: (size: Size) => void;
};

export function useZoomView(key: string | undefined, roomSize: Size): ZoomView {
  const [held, setHeld] = useState<{ key: string | undefined; view: View }>({ key, view: FIT });
  const [measured, setMeasured] = useState<{ key: string | undefined; size: Size } | null>(null);
  const natural = measured && measured.key === key ? measured.size : null;
  const box = natural ? fitSize(natural, roomSize) : { width: 0, height: 0 };
  const own = held.key === key ? held.view : FIT;
  // A window resized smaller holds a zoomed picture's pan inside the stage.
  const view = own.scale > 1 ? clampPan(own, box, roomSize) : own;
  const setView = (next: View) => setHeld({ key, view: next });
  return {
    view,
    setView,
    zoom: (dir) =>
      setView(zoomAbout(view, stepScale(view.scale, dir), { x: 0, y: 0 }, box, roomSize)),
    fit: () => setView(FIT),
    natural,
    setNatural: (size) => setMeasured({ key, size }),
  };
}
