// Convert a pointer's screen coords into canvas coords: shift by the canvas
// element's top-left, then divide by zoom (the canvas transform is
// `scale(zoom) translate(offset)`, so this inverts the scale). The result is
// pre-pan; callers that need fully world-space coords subtract the pan offset
// themselves.
export function pointerToCanvas(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  zoom: number,
): { x: number; y: number } {
  return { x: (clientX - rect.left) / zoom, y: (clientY - rect.top) / zoom };
}

// Viewport zoom bounds, shared by the +/- buttons and the pinch / wheel zoom
// (@liveworkspace/workbench/lib/zoom-range.ts).
export { ZOOM_MAX, ZOOM_MIN } from '@liveworkspace/workbench/lib/zoom-range';
