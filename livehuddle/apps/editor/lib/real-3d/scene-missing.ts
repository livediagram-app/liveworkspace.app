// Whether this browser gives the Space no WebGL (docs/specs/008-canvas/3d-engine.md "Without WebGL"): set by the 3D
// layer when it cannot make its renderer, read by the canvas, which then shows the pieces' own flat drawings on the
// floor (and the characters' sprites). No three.js here: the canvas imports it before the 3D code loads.
import { createStateStore } from '@liveworkspace/workbench/lib/state-store';
import { drawFiguresFlat, flatFigure } from '@livehuddle/avatar/flat-figure';
import { sceneReady } from './scene-ready';

const store = createStateStore(false);

export const sceneMissing = {
  get: store.get,
  subscribe: store.subscribe,
  set(missing: boolean): void {
    if (missing === store.get()) return;
    store.set(missing);
    if (!missing) {
      flatFigure.set(null);
      return;
    }
    // Nothing is coming: the opening screen waits no longer, and the characters are drawn flat.
    sceneReady.giveUp();
    void drawFiguresFlat().catch((err: unknown) => {
      console.warn('[real-3d] flat figures failed', { error: String(err) });
    });
  },
};
