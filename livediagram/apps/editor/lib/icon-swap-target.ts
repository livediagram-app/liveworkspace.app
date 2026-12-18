import { iconActsAsShape, type Element } from '@livediagram/document';

// Whether an icon dropped on `el` swaps its glyph (docs/specs/008-canvas/canvas-and-palette.md "Swapping an icon"):
// a standalone icon does, an icon acting as a shape does not. Its glyph is the shape the person drew (a folder), so an
// icon dropped on it stays an element of its own. The palette drop, the canvas drag and both mutators ask this.
export function isIconSwapTarget(el: Element | undefined): boolean {
  return !!el && el.type === 'shape' && el.shape === 'icon' && !iconActsAsShape(el);
}
