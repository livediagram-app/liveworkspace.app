// Chromium paints every text baseline on a whole CSS pixel of the untransformed layout, at any pixel
// density, and no CSS opts out; transforms move it after (docs/specs/004-interface-design/
// optical-alignment.md, "Why"). Each editor's e2e/optical-snap.spec.ts holds the browser to this.
export const paintedBaseline = (layoutBaseline: number): number => Math.round(layoutBaseline);

// The part of a text's baseline snap that a shape inherits from its fractional position, not from its
// own size and type: the snap where the shape sits, less the snap it would get on a whole pixel. The ink
// audit subtracts it, so a verdict never turns on unrelated content above the shape.
// Chromium paints an inline SVG at its layout left rounded to a whole CSS pixel, half a pixel rounding up, in the
// untransformed layout and whatever the zoom or pixel density: no CSS opts out (display, translateZ, will-change and
// a sub-pixel translate were tried). A glyph centred to the half pixel, a 16px icon in a 36px tile at the toolbar's
// 115% scale, is drawn up to half a pixel to one side by where the tile happens to sit. The ink audit subtracts it.
export const svgSnap = (layoutLeft: number): number => Math.round(layoutLeft) - layoutLeft;

export function inheritedSnap(baseline: number, shapeTop: number): number {
  const local = baseline - shapeTop;
  return paintedBaseline(baseline) - baseline - (paintedBaseline(local) - local);
}
