import { useSyncExternalStore } from 'react';
import { onZoomCeiling, zoomMax } from '@/lib/canvas';
import { ZOOM_MAX } from '@liveworkspace/workbench/lib/zoom-range';

const atRest = () => ZOOM_MAX;

/** How far the canvas may zoom in, followed as a photo page in focus raises it and lets it down
 *  (docs/specs/031-photo/photo-pages.md "Navigating"). */
export function useZoomMax(): number {
  return useSyncExternalStore(onZoomCeiling, zoomMax, atRest);
}
