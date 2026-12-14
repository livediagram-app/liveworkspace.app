// Telling a mouse wheel from a trackpad's two-finger scroll (docs/specs/008-canvas/avatar-mode.md "The camera"). Pure.

// `isMouseWheel` itself is shared with every editor's smooth zoom (`@liveworkspace/workbench/lib/smooth-zoom`).

/** How much a mouse wheel's scroll zooms: a notch (100 px) about 18%, in or out alike. */
export function wheelZoomFactor(deltaY: number, deltaMode: number): number {
  const px = deltaMode === 1 ? deltaY * 33 : deltaMode === 2 ? deltaY * 800 : deltaY;
  return Math.exp(-px / 500);
}
