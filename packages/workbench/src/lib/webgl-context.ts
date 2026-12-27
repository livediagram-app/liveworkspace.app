// A WebGL canvas's context at the ends of its life (livehuddle's docs/specs/008-canvas/3d-engine.md "The scene's GPU
// memory", livedesign's docs/specs/032-model/model-pages.md "The viewport"): given back when its view goes, and drawn
// into again when the browser took it away and handed it back. No three.js here: what it takes is typed by shape.

/** What `releaseWebGl` needs of a three.js renderer. */
export type ReleasableRenderer = {
  readonly domElement: HTMLCanvasElement;
  dispose: () => void;
  forceContextLoss: () => void;
};

/**
 * Lets a renderer go with its GPU memory. Disposing it alone frees what it was told of, and leaves its context (its
 * targets, shadow map and buffers) alive for as long as anything shared between scenes still names it. A canvas still
 * on the page a moment later has a new renderer on the same context (React's Strict Mode), so that one is kept.
 */
export function releaseWebGl(renderer: ReleasableRenderer): void {
  renderer.dispose();
  setTimeout(() => {
    if (!renderer.domElement.isConnected) renderer.forceContextLoss();
  }, 0);
}

/**
 * Runs `draw` when the canvas's lost context is back (a GPU reset, a driver update, a sleeping laptop): a view that
 * draws only on a change would stay blank until the next one. Returns the unregister.
 */
export function onWebGlRestored(canvas: HTMLCanvasElement, draw: () => void): () => void {
  canvas.addEventListener('webglcontextrestored', draw);
  return () => canvas.removeEventListener('webglcontextrestored', draw);
}
