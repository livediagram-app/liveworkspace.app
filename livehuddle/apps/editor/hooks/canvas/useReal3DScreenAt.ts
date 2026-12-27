import { useSyncExternalStore } from 'react';
import { readAt } from '@liveworkspace/workbench/lib/read-at';
import { real3DScreenAt, real3DView, subscribeReal3DView } from '@/lib/real-3d/real-3d-pick';

const none = () => () => {};

/**
 * Where a canvas point shows on the screen in Real 3D (real3DScreenAt), as a function that is new each time the scene
 * draws another view, so what is laid over the scene is placed again as the camera turns, tilts, pans or zooms
 * (docs/specs/008-canvas/3d-view.md "Editing in 3D"). `shows` is whether anything is laid there now: nothing re-renders
 * while it is false.
 */
export function useReal3DScreenAt(
  shows: boolean,
): (x: number, y: number) => { x: number; y: number } | null {
  const view = useSyncExternalStore(shows ? subscribeReal3DView : none, real3DView, () => 0);
  return (x, y) => readAt(view, () => real3DScreenAt(x, y));
}
